import { setLocalAudio } from "./slice";

export function clearLocalAudio() {
  return setLocalAudio(undefined);
}
