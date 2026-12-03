export function SetupRequired() {
  return (
    <div className="setup">
      <h1>Connect Supabase to continue</h1>
      <p>This build has no Supabase settings. Create <code>.env.local</code> from <code>.env.example</code> with:</p>
      <ul>
        <li><code>VITE_SUPABASE_URL</code></li>
        <li><code>VITE_SUPABASE_PUBLISHABLE_KEY</code></li>
      </ul>
      <p>On Vercel, add the same two variables under Project Settings → Environment Variables, then redeploy.</p>
    </div>
  );
}
