/**
 * Public sound engine entrypoint. AudioManager generates all impact, UI and
 * crowd envelopes locally and uses bundled samples when available.
 * No remote generation service or API key is required at runtime.
 */
export { AudioManager as SoundEngine, audio } from './AudioManager'
