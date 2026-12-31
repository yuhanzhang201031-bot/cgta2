"""Recompute adjacent decoded frame gray-value check. Requires FFmpeg/NumPy."""
from pathlib import Path
import subprocess,json,numpy as np
p=Path(__file__).resolve().parent;v=p/'PA88-The-Wing-of-Peace-silent-title.mp4'
b=subprocess.run(['ffmpeg','-v','error','-i',str(v),'-vf','scale=160:90,format=gray','-an','-f','rawvideo','-pix_fmt','gray','pipe:1'],check=True,capture_output=True).stdout
a=np.frombuffer(b,np.uint8).reshape(-1,90,160).astype(np.int16);assert len(a)==192
d=np.abs(np.diff(a,axis=0)).mean(axis=(1,2));global_change=np.abs(np.diff(a.mean(axis=(1,2))))
j={'method':'all decoded frames resized to 160×90 gray; actual adjacent frame mean absolute encoded gray difference, not physical brightness or epilepsy/accessibility certification','frame_count':len(a),'frame_pair_count':len(d),'overall_adjacent_difference_p95':round(float(np.percentile(d,95)),4),'max_adjacent_difference':round(float(d.max()),4),'max_pair_frames':[int(d.argmax()),int(d.argmax()+1)],'max_global_frame_mean_gray_change':round(float(global_change.max()),4),'frame_pairs_with_mean_abs_change_over_15_of_255':int(np.count_nonzero(d>15))}
(p/'motion-review.json').write_text(json.dumps(j,indent=2));print(j)
