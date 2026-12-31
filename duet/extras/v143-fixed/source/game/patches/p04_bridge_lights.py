# Night navigation lights: every ship's "bridge" node is an empty marker, so its
# bounding box is empty (+/-Infinity) and the two bridge-wing lights got NaN
# positions. They never rendered, but they made three.js log "Computed radius is
# NaN" and broke the glow object's bounding sphere. Skip them when the box is empty.
PATCHES = [
 ('f=p.min.y+(p.max.y-p.min.y)*.55;l.push({x:p.max.x+.2,y:f', 'f=p.min.y+(p.max.y-p.min.y)*.55;p.isEmpty()||l.push({x:p.max.x+.2,y:f'),
]
