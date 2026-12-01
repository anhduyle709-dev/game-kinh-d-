import * as THREE from "three";

const $ = id => document.getElementById(id);

const SERVER_URL = "https://the-last-night-server.onrender.com";

const socket = io(SERVER_URL, {
    transports: ["websocket", "polling"],
    autoConnect: false
});
let connected=false,room=null,playerId=null,host=false,ready=false,gameStarted=false,paused=false;
let peers={},keys={},mobile={f:false,b:false,l:false,r:false},mobileRun=false;
let yaw=0,pitch=0,elapsed=0,msgTimer=0,objectiveStep=0,lampOn=true;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x080d10);scene.fog=new THREE.FogExp2(0x0b1112,.027);
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.1,180);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.82;$("game").prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0x82939a,0x161b15,.55));const moon=new THREE.DirectionalLight(0x9ba9b2,.72);moon.position.set(-25,35,-10);moon.castShadow=true;scene.add(moon);
const lamp=new THREE.SpotLight(0xdce5d6,65,27,Math.PI/7,.42,1.2);lamp.target.position.set(0,0,-1);camera.add(lamp);camera.add(lamp.target);scene.add(camera);
const point=new THREE.PointLight(0xc38f55,2.1,11);point.position.set(-10,3,-18);scene.add(point);
const mat=(c,r=1)=>new THREE.MeshStandardMaterial({color:c,roughness:r}), boxGeo=new THREE.BoxGeometry(1,1,1),cylGeo=new THREE.CylinderGeometry(1,1,1,10),coneGeo=new THREE.ConeGeometry(1,1,8);
const ground=mat(0x202923),mud=mat(0x302f26),wood=mat(0x332820),old=mat(0x514333),wall=mat(0x6b6859),roof=mat(0x292b27),leaf=mat(0x17231c),trunk=mat(0x30271e);
const colliders=[],items=[],otherMeshes=new Map();const local={pos:new THREE.Vector3(0,1.7,13),radius:.38};
function mesh(g,m,x,y,z,sx=1,sy=1,sz=1,cast=true){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=cast;o.receiveShadow=true;scene.add(o);return o}
function block(x,y,z,sx,sy,sz,m,collision=false){mesh(boxGeo,m,x,y,z,sx,sy,sz);if(collision)colliders.push({x,z,hx:sx/2,hz:sz/2})}
function tree(x,z,s=1){mesh(cylGeo,trunk,x,1.5*s,z,.22*s,1.5*s,.22*s);mesh(coneGeo,leaf,x,3.1*s,z,1.25*s,3.2*s,1.25*s)}
function house(x,z,rot=0,lit=false){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;scene.add(g);function add(geo,ma,px,py,pz,sx,sy,sz){const o=new THREE.Mesh(geo,ma);o.position.set(px,py,pz);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;g.add(o)}
add(boxGeo,wall,0,1.55,0,6,3.1,5);add(coneGeo,roof,0,4,0,4.4,2.3,4).rotation.y=Math.PI/4;add(boxGeo,wood,0,1.05,2.53,1.25,2.1,.12);add(boxGeo,old,-1.65,1.5,2.56,.9,1.15,.08);add(boxGeo,old,1.65,1.5,2.56,.9,1.15,.08);add(boxGeo,mat(0x111a1b),-1.65,1.5,2.62,.65,.85,.03);add(boxGeo,mat(0x111a1b),1.65,1.5,2.62,.65,.85,.03);if(lit){const l=new THREE.PointLight(0xc28a50,2.5,12);l.position.set(x,2.3,z+3);scene.add(l)}colliders.push({x,z,hx:3.2,hz:2.8})}
mesh(boxGeo,ground,0,-.35,0,110,.6,110,false);block(0,-.02,0,7,.12,85,mud);
for(let i=0;i<15;i++)tree((i%2?-1:1)*(8+Math.random()*7),-36+i*5.2,.75+Math.random()*.55);
house(-10,-18,.12,true);house(10,-31,-.15);house(-12,2,.08);house(12,15,Math.PI+.1);house(-10,28,-.1);
for(let z=-35;z<35;z+=13){block(-4.8,4,z,.18,8,.18,wood);block(-4.8,7.3,z,2.2,.14,.14,old)}
for(let z=-38;z<40;z+=8){mesh(boxGeo,mat(0x282d25),-17,.02,z,17,.1,5,false);mesh(boxGeo,mat(0x282d25),17,.02,z,17,.1,5,false)}
mesh(cylGeo,mat(0x4c4b40),0,.55,-7,1.45,.95,1.45);mesh(cylGeo,mat(0x090d0d),0,1.05,-7,1.05,.12,1.05);
block(0,2.55,-8.25,.15,3,.15,wood);block(0,2.55,-5.75,.15,3,.15,wood);block(0,4,-7,2.8,.18,.18,old);
for(let i=0;i<9;i++)tree(-28+i*7,-48-Math.random()*6,1.4);
const lanterns=[];for(const [x,z] of [[-4,-11],[-4,10],[4,-29]]){const l=new THREE.PointLight(0xc18c4e,1.7,9);l.position.set(x,3,z);scene.add(l);lanterns.push(l);mesh(boxGeo,mat(0x171916),x,3.3,z,.22,.35,.22)}
const silhouette=new THREE.Group();scene.add(silhouette);const dark=mat(0x050707);const body=new THREE.Mesh(new THREE.CylinderGeometry(.28,.42,1.65,8),dark);body.position.y=1.25;silhouette.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.28,10,8),dark);head.position.y=2.25;silhouette.add(head);silhouette.position.set(0,0,-34);silhouette.visible=false;
function item(id,name,x,y,z,g,m,s){const o=mesh(g,m,x,y,z,...s);o.userData={id,name};items.push(o);return o}
item("key","Chìa khóa cũ",2,.35,-7,cylGeo,mat(0xb29a60),[.12,.06,.35]);
item("letter","Lá thư nhàu",-5,.5,-17,boxGeo,mat(0xc2b99b),[.45,.04,.32]);
item("radio","Máy radio",-5,1.1,-13,boxGeo,mat(0x252a27),[.55,.35,.3]);
item("shrine","Ngôi miếu cuối làng",0,.5,-43,boxGeo,mat(0x36372e),[4,1,3]);

function say(t,sec=4){$("message").textContent=t;$("message").classList.add("show");msgTimer=sec}
function objective(t){$("objective").textContent=t}

// CHAT UI
function addChatMessage(data) {
  const wrap = $("chatMessages");
  const line = document.createElement("div");
  line.className = "chat-line";

  const name = document.createElement("span");
  name.className = "chat-name";
  name.textContent = data.name || "Người chơi";

  const message = document.createElement("span");
  message.className = "chat-text";
  message.textContent = data.text || "";

  const time = document.createElement("span");
  time.className = "chat-time";
  time.textContent = data.time
    ? new Date(data.time).toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit"
      })
    : "";

  line.append(name, message, time);
  wrap.appendChild(line);
  wrap.scrollTop = wrap.scrollHeight;
}

function systemChat(text) {
  const line = document.createElement("div");
  line.className = "chat-system";
  line.textContent = text;
  $("chatMessages").appendChild(line);
  $("chatMessages").scrollTop = $("chatMessages").scrollHeight;
}

function openChat() {
  if (!room) {
    say("Bạn cần vào phòng trước khi chat.");
    return;
  }

  $("chatPanel").classList.remove("hidden");
  $("chatToggle").classList.add("hidden");
  $("chatInput").focus();
}

function closeChat() {
  $("chatPanel").classList.add("hidden");
  $("chatToggle").classList.remove("hidden");
  $("chatInput").blur();
}

function sendChat() {
  const input = $("chatInput");
  const text = input.value.trim();

  if (!text || !room) return;

  socket.emit("chat:send", { text });
  input.value = "";
}

function updateHUD(){lamp.visible=lampOn;$("net").textContent=connected?(room?`ROOM ${room.code}`:"ONLINE"):"OFFLINE";$("net").style.color=connected?"#a8b59b":"#b87968"}
function interact(){if(!gameStarted||paused)return;let best=null,d=2.8;for(const o of items){if(o.userData.hidden)continue;let n=camera.position.distanceTo(o.position);if(n<d){d=n;best=o}}if(!best)return;
 const id=best.userData.id;
 if(id==="key"&&objectiveStep===0){best.visible=false;best.userData.hidden=true;objectiveStep=1;socket.emit("game:action",{type:"pickup",item:"key"});objective("Đọc lá thư gần căn nhà đầu làng.");say("Chiếc chìa khóa lạnh buốt. Trên thân chìa có khắc tên nhà bạn.");}
 else if(id==="letter"&&objectiveStep===1){objectiveStep=2;socket.emit("game:action",{type:"read-letter"});objective("Tìm chiếc radio trong căn nhà có ánh đèn.");say("Lá thư: “Nếu nghe thấy tiếng gõ ba lần, đừng nhìn qua cửa sổ. Nó sẽ biết bạn đã nghe thấy.”",6)}
 else if(id==="radio"&&objectiveStep===2){objectiveStep=3;socket.emit("game:action",{type:"radio"});objective("Đi đến ngôi miếu cuối con đường.");say("BĂNG GHI ÂM: “Chú không ở trong nhà. Chú đang đứng ngoài sân...”",6);silhouette.visible=true;}
 else if(id==="shrine"&&objectiveStep>=3){socket.emit("game:action",{type:"ending"});$("endingText").textContent="Bạn đến ngôi miếu. Điện thoại của chú đang phát cuộc gọi từ chính số của bạn. Từ phía sau vang lên: “Cháu về muộn quá.”"; $("ending").classList.remove("hidden");gameStarted=false;}
}
function collides(p){for(const c of colliders)if(Math.abs(p.x-c.x)<c.hx+local.radius&&Math.abs(p.z-c.z)<c.hz+local.radius)return true;return false}
function move(dt){let f=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),r=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),d=new THREE.Vector3();if(keys.KeyW||keys.ArrowUp||mobile.f)d.add(f);if(keys.KeyS||keys.ArrowDown||mobile.b)d.sub(f);if(keys.KeyD||keys.ArrowRight||mobile.r)d.add(r);if(keys.KeyA||keys.ArrowLeft||mobile.l)d.sub(r);if(d.lengthSq()){d.normalize().multiplyScalar((keys.ShiftLeft||keys.ShiftRight||mobileRun?5.2:3.15)*dt);let p=local.pos.clone().add(d),px=local.pos.clone();px.x=p.x;if(!collides(px))local.pos.x=p.x;let pz=local.pos.clone();pz.z=p.z;if(!collides(pz))local.pos.z=p.z;}local.pos.x=THREE.MathUtils.clamp(local.pos.x,-35,35);local.pos.z=THREE.MathUtils.clamp(local.pos.z,-49,42);camera.position.copy(local.pos);camera.rotation.order="YXZ";camera.rotation.y=yaw;camera.rotation.x=pitch}
function createPeer(id,data){if(id===socket.id)return;let g=otherMeshes.get(id);if(!g){g=new THREE.Group();const m=mat(0x777c70);const b=new THREE.Mesh(new THREE.CapsuleGeometry(.35,1,4,8),m);b.position.y=1;g.add(b);const h=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),m);h.position.y=1.8;g.add(h);const light=new THREE.PointLight(0x9cae8c,.5,2);light.position.y=2;g.add(light);scene.add(g);otherMeshes.set(id,g)}if(data){g.position.set(data.x,0,data.z);g.rotation.y=data.yaw||0;g.visible=true}}
function removePeer(id){const g=otherMeshes.get(id);if(g){scene.remove(g);otherMeshes.delete(id)}}
function renderPlayers(list){const wrap=$("players");wrap.innerHTML="";for(const p of list){const row=document.createElement("div");row.className="playerrow";row.textContent=p.name+(p.host?" · CHỦ PHÒNG":"")+(p.ready?" · SẴN SÀNG":"");wrap.appendChild(row)}}
function setRoomUI(data){room=data;host=data.hostId===socket.id;$("roomInfo").textContent=`Mã phòng: ${data.code} · ${data.players.length}/4 người`;renderPlayers(data.players);$("ready").classList.remove("hidden");$("start").classList.toggle("hidden",!host);$("ready").textContent=ready?"HỦY SẴN SÀNG":"SẴN SÀNG";updateHUD()}
function connect(){if(!connected){socket.connect();$("roomInfo").textContent="Đang kết nối máy chủ..."}}
function name(){return $("playerName").value.trim().slice(0,18)||"Người chơi"}
$("createRoom").onclick=()=>{connect();socket.once("connect",()=>socket.emit("room:create",{name:name(),visibility:"private"}));if(socket.connected)socket.emit("room:create",{name:name(),visibility:"private"})};
$("publicRooms").onclick=()=>{connect();const run=()=>socket.emit("room:list");socket.connected?run():socket.once("connect",run)};
$("joinRoom").onclick=()=>{const code=$("roomCode").value.trim().toUpperCase();if(!code)return $("roomInfo").textContent="Nhập mã phòng.";connect();const run=()=>socket.emit("room:join",{code,name:name()});socket.connected?run():socket.once("connect",run)};
$("ready").onclick=()=>{ready=!ready;socket.emit("room:ready",{ready});$("ready").textContent=ready?"HỦY SẴN SÀNG":"SẴN SÀNG"};
$("start").onclick=()=>socket.emit("room:start");$("resume").onclick=()=>{paused=false;$("pause").classList.add("hidden");document.body.requestPointerLock?.()};
$("leave").onclick=()=>{socket.emit("room:leave");location.reload()};$("backLobby").onclick=()=>location.reload();
socket.on("connect",()=>{connected=true;playerId=socket.id;updateHUD();$("roomInfo").textContent="Đã kết nối máy chủ. Tạo phòng hoặc nhập mã."});
socket.on("disconnect",()=>{connected=false;room=null;updateHUD();$("roomInfo").textContent="Mất kết nối máy chủ. Hãy thử tải lại."});
socket.on("room:error",m=>say(m.message||"Không thể thực hiện thao tác.",4));
socket.on("room:created",setRoomUI);socket.on("room:joined",setRoomUI);socket.on("room:updated",setRoomUI);
socket.on("room:list",list=>{if(!list.length){$("roomInfo").textContent="Không có phòng công khai đang chờ.";return}const r=list[0];$("roomCode").value=r.code;$("roomInfo").textContent=`Phòng công khai ${r.code} (${r.count}/4). Nhấn THAM GIA PHÒNG.`});
socket.on("game:started",data=>{gameStarted=true;paused=false;$("lobby").classList.add("hidden");objective("Tìm chiếc chìa khóa bên giếng làng.");say("Đêm bắt đầu. Hãy tìm chiếc chìa khóa bên giếng.",5);document.body.requestPointerLock?.();});
socket.on("game:state",state=>{if(state.players)for(const [id,p] of Object.entries(state.players))createPeer(id,p);if(state.items)for(const id of state.items){const o=items.find(x=>x.userData.id===id);if(o){o.visible=false;o.userData.hidden=true}}if(state.objective!=null)objectiveStep=state.objective});
socket.on("player:update",p=>createPeer(p.id,p));socket.on("player:left",d=>removePeer(d.id));
socket.on("player:state",state=>{for(const [id,p] of Object.entries(state))if(id!==socket.id)createPeer(id,p)});
socket.on("game:event",e=>{if(e.type==="message")say(e.text);if(e.type==="objective")objective(e.text);if(e.type==="figure")silhouette.visible=true;if(e.type==="ending"){$("endingText").textContent=e.text;$("ending").classList.remove("hidden")}});

/* THE LAST NIGHT - MULTIPLAYER CHAT */
.chat-panel {
  position: fixed;
  left: 24px;
  bottom: 24px;
  width: min(360px, calc(100vw - 32px));
  height: 330px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  background: rgba(7, 12, 10, .94);
  border: 1px solid rgba(143, 164, 137, .35);
  box-shadow: 0 8px 35px #0009;
  color: #e0e8df;
  font-family: Arial, sans-serif;
}

.chat-panel.hidden,
.chat-toggle.hidden {
  display: none !important;
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px;
  color: #a6c49f;
  border-bottom: 1px solid #394438;
  font-size: 12px;
  letter-spacing: 1px;
}

.chat-header button {
  background: transparent;
  color: #ddd;
  border: 0;
  font-size: 22px;
  cursor: pointer;
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  font-size: 13px;
}

.chat-line {
  overflow-wrap: anywhere;
  line-height: 1.4;
}

.chat-name {
  display: block;
  color: #9bc6a0;
  font-size: 11px;
  margin-bottom: 3px;
  font-weight: bold;
}

.chat-text {
  color: #e1e5df;
}

.chat-system {
  color: #a48f70;
  font-size: 11px;
  font-style: italic;
}

.chat-time {
  color: #68746b;
  font-size: 10px;
  margin-left: 5px;
}

.chat-input-row {
  display: flex;
  padding: 9px;
  gap: 6px;
  border-top: 1px solid #394438;
}

.chat-input-row input {
  flex: 1;
  min-width: 0;
  background: #1b241e;
  color: white;
  border: 1px solid #465347;
  padding: 10px;
  outline: none;
}

.chat-input-row button {
  background: #526d50;
  color: white;
  border: 0;
  padding: 0 13px;
  cursor: pointer;
}

.chat-hint {
  padding: 0 10px 8px;
  color: #778477;
  font-size: 10px;
}

.chat-toggle {
  position: fixed;
  left: 24px;
  bottom: 24px;
  z-index: 19;
  background: #18231c;
  border: 1px solid #687b65;
  color: #c6d9c1;
  padding: 11px 18px;
  cursor: pointer;
}

@media(max-width:600px) {
  .chat-panel {
    left: 8px;
    bottom: 90px;
    width: calc(100vw - 16px);
    height: 270px;
  }

  .chat-toggle {
    left: 12px;
    bottom: 85px;
  }
}

document.addEventListener("pointerlockchange",()=>{if(gameStarted&&!document.pointerLockElement&&!paused){paused=true;$("pause").classList.remove("hidden")}});
document.addEventListener("mousemove",e=>{if(document.pointerLockElement&&!paused){yaw-=e.movementX*.0022;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0018,-1.35,1.35)}});
document.addEventListener("keydown",e=>{keys[e.code]=true;if(e.code==="KeyF"&&gameStarted){lampOn=!lampOn;updateHUD()}if(e.code==="KeyE")interact();if(e.code==="Escape"&&gameStarted&&!paused){paused=true;$("pause").classList.remove("hidden")}});
document.addEventListener("keyup",e=>keys[e.code]=false);
document.querySelectorAll("[data-m]").forEach(b=>{let k=b.dataset.m,map={f:"f",b:"b",l:"l",r:"r"};b.addEventListener("pointerdown",e=>{e.preventDefault();mobile[map[k]]=true});["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,()=>mobile[map[k]]=false))});
$("mobileUse").onclick=interact;$("mobileLamp").onclick=()=>{lampOn=!lampOn;updateHUD()};
if(matchMedia("(pointer:coarse)").matches){$("mobileControls").classList.remove("hidden");renderer.domElement.addEventListener("touchstart",e=>{if(e.touches.length===1)window.touchLook={x:e.touches[0].clientX,y:e.touches[0].clientY}},{passive:true});renderer.domElement.addEventListener("touchmove",e=>{if(window.touchLook&&e.touches.length===1){const t=e.touches[0];yaw-=(t.clientX-window.touchLook.x)*.004;pitch=THREE.MathUtils.clamp(pitch-(t.clientY-window.touchLook.y)*.003,-1.35,1.35);window.touchLook={x:t.clientX,y:t.clientY}}},{passive:true})}
let lastSend=0,lastClock=0;function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);if(gameStarted&&!paused){move(dt);elapsed+=dt;if(msgTimer>0){msgTimer-=dt;if(msgTimer<=0)$("message").classList.remove("show")}lanterns.forEach((l,i)=>l.intensity=1.2+Math.sin(elapsed*4+i*3)*.4);if(elapsed-lastClock>1){lastClock=elapsed;const m=47+Math.floor(elapsed/18);$("clock").textContent=(m>=60?"00":"23")+":"+String(m%60).padStart(2,"0")}if(elapsed-lastSend>.05&&connected&&room){lastSend=elapsed;socket.emit("player:move",{x:local.pos.x,z:local.pos.z,yaw,ready})}
if(silhouette.visible){const target=camera.position.clone();target.y=0;let p=silhouette.position.clone();p.y=0;const dist=p.distanceTo(target);if(dist>4){p.lerp(target,dt*.035);silhouette.position.x=p.x;silhouette.position.z=p.z;silhouette.lookAt(camera.position.x,1,camera.position.z)}if(dist<7&&Math.random()<.003)say("Đừng quay lại.",2)}
const best=items.filter(o=>!o.userData.hidden).map(o=>[o,camera.position.distanceTo(o.position)]).filter(x=>x[1]<2.8).sort((a,b)=>a[1]-b[1])[0];if(best){$("prompt").innerHTML="<b>[E]</b>"+best[0].userData.name;$("prompt").classList.add("show")}else $("prompt").classList.remove("show")}
renderer.render(scene,camera)}
const clock=new THREE.Clock();animate();addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
updateHUD();
