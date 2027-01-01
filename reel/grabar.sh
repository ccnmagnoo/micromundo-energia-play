n=5210; for g in "$@"; do n=$((n+1)); (node grabar.mjs $g "" $n 2>&1 | grep -v 404 | cut -c1-300) & done; wait
