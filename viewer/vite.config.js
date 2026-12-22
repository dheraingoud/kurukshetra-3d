// Vite config: the film is the main page, served at / in dev and in the build.
export default { server: { port: 5180, strictPort: true, fs: { allow: [".."] } }, build: { target: "esnext" } };
