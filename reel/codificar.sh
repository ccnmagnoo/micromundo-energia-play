# Codifica el MP4 final con el volumen cerca de -14 LUFS.
FF=/c/Users/crcam/AppData/Local/CapCut/Apps/7.1.0.2881/ffmpeg.exe
$FF -y -hide_banner -loglevel error -framerate 30 -i tomas/montaje/%04d.jpg -i tomas/sonido.wav -t 30 -vf "scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p" -af "volume=1.8dB,alimiter=limit=0.84:level=disabled" -c:v h264_nvenc -preset p7 -rc vbr -cq 24 -b:v 9M -maxrate 12M -bufsize 18M -profile:v high -g 60 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -movflags +faststart reel-micromundo-energia-play.mp4
$FF -hide_banner -i reel-micromundo-energia-play.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "Duration|Stream|I:|LRA:|Peak:|frame=" | tail -7; ls -la *.mp4
