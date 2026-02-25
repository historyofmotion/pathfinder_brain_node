const defaultProjectId = "vcbpglhpwkzhwxpcyiqm";
const defaultAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjYnBnbGhwd2t6aHd4cGN5aXFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA2NzYxNjksImV4cCI6MjA4NjI1MjE2OX0.H0Dnidf7059V5YVuk1MA2sx_PlANwXbweQdtCQ-q1GA";

// Allow running outside Codex/Figma Make by reading standard Vite env vars.
export const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID || defaultProjectId;
export const publicAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || defaultAnonKey;
export const functionName = import.meta.env.VITE_SUPABASE_FUNCTION_NAME || "make-server-091c8fd9";
