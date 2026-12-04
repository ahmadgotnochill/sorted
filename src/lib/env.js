// Reads a required environment variable and fails with a message a beginner can act on.
export function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing environment variable ${name}. Add it to .env.local (local) or Vercel > Settings > Environment Variables. See SETUP_A.md.`
    );
  }
  return value;
}
