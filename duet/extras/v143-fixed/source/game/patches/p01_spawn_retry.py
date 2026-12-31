# Deploy after "Return to hangar" silently failed when the local server's clock
# (fixed-step, capped catch-up) lagged the respawn screen's wall-clock countdown.
# Now a spawn rejected only because of remaining wait is retried automatically.
PATCHES = [
 ('requestSpawn(e,t,i,r,n,s){this.loadout=t,',
  'requestSpawn(e,t,i,r,n,s){clearTimeout(this.spawnRetryT),clearTimeout(this.spawnTo),this.spawnTries=0,this.lastSpawn=[e,t,i,r,n,s],this.loadout=t,'),
 ('cl:s??void 0}),setTimeout(()=>{this.pendingSpawn&&(this.pendingSpawn=!1,this.respawnShown=!1)},4e3)}',
  'cl:s??void 0}),this.spawnTo=setTimeout(()=>{this.pendingSpawn&&(this.pendingSpawn=!1,this.respawnShown=!1)},4e3)}'),
 ('onSpawned(e){if(this.pendingSpawn=!1,!e.ok){',
  'onSpawned(e){if(clearTimeout(this.spawnTo),!e.ok&&e.wait>0&&e.wait<30&&this.lastSpawn&&!this.ended&&++this.spawnTries<=5){let a=this.spawnTries;this.spawnRetryT=setTimeout(()=>{this.requestSpawn(...this.lastSpawn),this.spawnTries=a},Math.ceil(e.wait*1e3)+80);return}if(this.pendingSpawn=!1,!e.ok){'),
 ('dispose(){this.offLang(),this.hud.instruments.dispose(),vt.stopAll();',
  'dispose(){clearTimeout(this.spawnRetryT),clearTimeout(this.spawnTo),this.offLang(),this.hud.instruments.dispose(),vt.stopAll();'),
]
