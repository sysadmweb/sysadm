import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://bqxitwbjgkmwcnhqrcsq.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJxeGl0d2JqZ2ttd2NuaHFyY3NxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3NDg5NjcsImV4cCI6MjExMzMyNDk2N30.FDrXp3HuM4_pvr8Vxdtct0OGLDRVCwQsSlZFXMNK4XE";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});
