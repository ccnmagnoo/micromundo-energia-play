node sonar.mjs 2>&1 | grep pico &
bash grabar.sh mundo,carbon eolica,solar vecinos,apagon; wait
for k in 0 1 2; do (node montar.mjs $((k*300)) $((k*300+300)) 1 montaje $((5241+k)) 2>&1 | grep -v 404 | cut -c1-300) & done; wait
ls tomas/montaje | wc -l; bash codificar.sh
