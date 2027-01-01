# prueba.sh cuadros grupo1 grupo2 grupo3: cada grupo de tomas corre en paralelo
c=$1; shift; n=5200; for g in "$@"; do n=$((n+1)); (node grabar.mjs $g $c $n 2>&1 | grep -v 404 | cut -c1-300) & done; wait
