#!/bin/bash
# Before publishing: give each file's address a short code of its contents, so that a browser never mixes old and new files.
cd "$(dirname "$0")" || exit 1
code() { shasum -a 256 "$1" | cut -c1-8; }
sed -i '' -E "s#(\"\./engine\.js)(\?v=[0-9a-f]+)?\"#\1?v=$(code engine.js)\"#; s#(\"\./voice\.js)(\?v=[0-9a-f]+)?\"#\1?v=$(code voice.js)\"#" app.js
sed -i '' -E "s#(href=\"style\.css)(\?v=[0-9a-f]+)?\"#\1?v=$(code style.css)\"#; s#(src=\"app\.js)(\?v=[0-9a-f]+)?\"#\1?v=$(code app.js)\"#" index.html
