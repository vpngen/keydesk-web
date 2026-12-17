# Keydesk start


## Ubuntu 20+ (WSL2 Ok)
```
install postgresql
service postgresql start
```
## Init:
```
./keys/000-create
./keys/001-init
./keys/002-feel
./keys/003-role
```
## Start:
```
./keys/keydesk -id GMXNI523PJFD7A36I7T5MKZ524 -l 127.0.0.1:8080 -c ./ -w ./dist
```

---

# Vpn-profile spa

## Project setup
```
npm install
```

### Compiles and hot-reloads for development
```
npm run dev
```

### Compiles and minifies for production
```
npm run build
```

### Demo build: one HTML file without a backend
```
node dev/build-demo.mjs
```
Writes `dist-demo/keydesk-demo.html`: open it from disk (file://), no server needed.
The backend lives in the browser (`src/demo/`), the panel at the bottom right switches
PRO / regular / VIP look, resets achievements and mock data. Nothing of `src/demo/`
reaches the regular build; it is compiled in only with `--mode demo`.

### Customize configuration
See [Configuration Reference](https://cli.vuejs.org/config/).
