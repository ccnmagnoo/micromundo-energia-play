# hoja.sh salida.jpg columnas archivos...
FF=/c/Users/crcam/AppData/Local/CapCut/Apps/7.1.0.2881/ffmpeg.exe; o=$1; c=$2; shift 2; n=$#; a=(); f=""; k=0; for x in "$@"; do a+=(-i "$x"); f+="[$k:v]scale=360:-2[v$k];"; k=$((k+1)); done
l=""; for ((i=0;i<n;i++)); do l+="$([ $i -gt 0 ] && echo '|')$((i%c*360))_$((i/c*640))"; done; v=""; for ((i=0;i<n;i++)); do v+="[v$i]"; done
$FF -y -loglevel error "${a[@]}" -filter_complex "${f}${v}xstack=inputs=$n:layout=$l:fill=black" -frames:v 1 -q:v 3 "$o"
