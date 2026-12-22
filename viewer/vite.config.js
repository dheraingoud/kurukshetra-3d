// Vite config: dev serves the film (days.html) and the asset bench (index.html); the build ships only the film.
export default { server: { port: 5180, strictPort: true, fs: { allow: [".."] } }, build: { target: "esnext", rollupOptions: { input: ["days.html"] } } };
