Source for bundled vendor code. Rebuild the globe bundle after editing `globe.js`:

    npm i three esbuild && npx esbuild web/src/globe.js --bundle --minify --format=esm --outfile=web/vendor/globe.js
