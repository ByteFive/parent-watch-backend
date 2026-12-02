import User from "../models/user.js";
import { reverseGeocode } from "../utils/geocoder.js";
import { isValidCoordinate } from "../utils/locationValidation.js";

const SAVE_INTERVAL_MS = 60 * 60 * 1000;
const CURRENT_PERSIST_INTERVAL_MS = 15 * 1000;
const MAX_ACCURACY_METERS = 100;

const currentPositions = new Map();
const activeSharers = new Set();
const lastSaved = new Map();
const lastCurrentPersistedAt = new Map();
const saving = new Set();
const currentPersistenceQueues = new Map();

export { isValidCoordinate };


export function setCurrentPosition(userId, { lat, lng, accuracy }) {
  const position = {
    lat,
    lng,
    accuracy: Number.isFinite(accuracy) ? accuracy : null,
    at: new Date(),
  };
  const id = String(userId);
  currentPositions.set(id, position);
  activeSharers.add(id);
  return position;
}

export function getCurrentPosition(userId) {
  return currentPositions.get(String(userId)) ?? null;
}

export function isSharing(userId) {
  return activeSharers.has(String(userId));
}

// Desconectar não apaga a última posição conhecida.
export function markOffline(userId) {
  const id = String(userId);
  activeSharers.delete(id);
  currentPositions.delete(id);
}

export async function getLastKnownPosition(userId) {
  const id = String(userId);
  const inMemory = getCurrentPosition(id);
  if (inMemory) return inMemory;

  const user = await User.findById(id).select("currentLocation lastLocations").lean();
  // Compatibilidade com contas criadas antes da persistência de currentLocation.
  return user?.currentLocation ?? user?.lastLocations?.at(-1) ?? null;
}

export async function persistCurrentPosition(userId, position) {
  const id = String(userId);
  const now = Date.now();
  const lastPersisted = lastCurrentPersistedAt.get(id) ?? 0;
  if (now - lastPersisted < CURRENT_PERSIST_INTERVAL_MS) return;

  lastCurrentPersistedAt.set(id, now);
  const previous = currentPersistenceQueues.get(id) ?? Promise.resolve();
  const task = previous
    .catch(() => undefined)
    .then(() => User.updateOne(
      { _id: id },
      { $set: { currentLocation: position } },
    ));

  currentPersistenceQueues.set(id, task);
  try {
    await task;
  } catch (error) {
    lastCurrentPersistedAt.delete(id);
    throw error;
  } finally {
    if (currentPersistenceQueues.get(id) === task) {
      currentPersistenceQueues.delete(id);
    }
  }
}

async function getLastSaved(id) {
  if (lastSaved.has(id)) return lastSaved.get(id);

  const user = await User.findById(id).select("lastLocations").lean();
  const last = user?.lastLocations?.at(-1) ?? null;
  if (last) lastSaved.set(id, last);
  return last;
}

export async function saveIfNeeded(userId, position) {
  const id = String(userId);
  if (saving.has(id)) return;

  // Histórico só recebe posições com precisão conhecida e de até 100 m.
  if (position.accuracy === null || position.accuracy > MAX_ACCURACY_METERS) return;

  saving.add(id);
  try {
    const previous = await getLastSaved(id);
    if (previous && new Date(position.at).getTime() - new Date(previous.at).getTime() < SAVE_INTERVAL_MS) {
      return;
    }

    const place = await reverseGeocode(position.lat, position.lng);
    const entry = {
      lat: position.lat,
      lng: position.lng,
      accuracy: position.accuracy,
      address: place.address,
      city: place.city,
      at: position.at,
    };

    await User.updateOne(
      { _id: id },
      { $push: { lastLocations: { $each: [entry], $slice: -3 } } },
    );
    lastSaved.set(id, entry);
  } finally {
    saving.delete(id);
  }
}

export async function getLastLocations(userId) {
  const user = await User.findById(userId).select("lastLocations").lean();
  if (!user) return null;
  return [...(user.lastLocations ?? [])].reverse();
}
