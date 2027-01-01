import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { Script, TextRecognition } from '@capacitor-mlkit/text-recognition';
import './style.css';

const DONGS = {
  '501': { type: 'corridor', maxFloor: 15 },
  '502': { type: 'lines', lines: { '12': 15, '34': 15 } },
  '503': { type: 'lines', lines: { '12': 10, '34': 9 } },
  '504': { type: 'lines', lines: { '12': 11, '34': 11 } },
  '505': { type: 'lines', lines: { '12': 11, '34': 11 } },
  '506': { type: 'lines', lines: { '12': 15, '34': 15 } }
};
const METERS = [{id:'heating',label:'난방'},{id:'hot',label:'온수'},{id:'cold',label:'냉수'}];
const STORE = 'apt-meter-records-v1';
const state = { dong:'505', line:'12', descFloors:true, roomIdx:0, meter:'heating', photo:null, records:readStore(), previous:{} };
const $ = id => document.getElementById(id);
function readStore(){try{return JSON.parse(localStorage.getItem(STORE)||'{}')}catch{return {}}}
function persist(){localStorage.setItem(STORE,JSON.stringify(state.records))}
function cleanDigits(v){return String(v??'').replace(/\D/g,'')}
function buildRooms(){
  const cfg=DONGS[state.dong],max=cfg.type==='corridor'?cfg.maxFloor:cfg.lines[state.line];
  const floors=Array.from({length:max},(_,i)=>max-i);if(!state.descFloors)floors.reverse();
  const rooms=[];
  for(const floor of floors){const units=cfg.type==='corridor'?[5,4,3,2,1]:(state.line==='12'?[2,1]:[4,3]);for(const unit of units)rooms.push({ho:`${floor}${String(unit).padStart(2,'0')}`,floor})}
  return rooms;
}
function currentRoom(){const rooms=buildRooms();state.roomIdx=Math.max(0,Math.min(rooms.length-1,state.roomIdx));return rooms[state.roomIdx]}
function roomKey(){return `${state.dong}-${currentRoom().ho}`}
function currentRecord(){return state.records[roomKey()]||{}}
function previousValue(){return state.previous[roomKey()]?.[state.meter]||''}
function setStatus(message,warn=false){$('status').textContent=message;$('status').className=warn?'status warn':'status'}
function render(){
  $('dong').value=state.dong;$('line').value=state.line;$('lineField').hidden=DONGS[state.dong].type==='corridor';
  const room=currentRoom();$('room').textContent=`${state.dong}동 ${room.ho}호`;$('roomMeta').textContent=`${room.floor}층 · ${state.descFloors?'내림차순':'오름차순'}`;
  document.querySelectorAll('[data-meter]').forEach(b=>b.classList.toggle('active',b.dataset.meter===state.meter));
  $('reading').value=currentRecord()[state.meter]||'';$('previous').textContent=previousValue()||'—';
  $('difference').textContent=$('reading').value&&previousValue()?String(Number($('reading').value)-Number(previousValue())):'—';renderRecords();
}
function renderRecords(){
  const rows=Object.entries(state.records).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`<tr><td>${k.replace('-', '동 ')+'호'}</td><td>${v.heating||'—'}</td><td>${v.hot||'—'}</td><td>${v.cold||'—'}</td></tr>`).join('');
  $('recordRows').innerHTML=rows||'<tr><td colspan="4">저장된 검침값이 없습니다.</td></tr>';
}
function candidateFromText(result){
  const candidates=[];for(const block of result.blocks||[]){const digits=cleanDigits(block.text);if(digits.length>=3)candidates.push({text:digits,area:(block.boundingBox?.right-block.boundingBox?.left||0)*(block.boundingBox?.bottom-block.boundingBox?.top||0)})}
  candidates.sort((a,b)=>b.text.length-a.text.length||b.area-a.area);return candidates[0]?.text||cleanDigits(result.text).match(/\d{3,}/)?.[0]||'';
}
async function takePhoto(source=CameraSource.Camera){
  try{setStatus('카메라를 여는 중...');const photo=await Camera.getPhoto({quality:95,allowEditing:false,resultType:CameraResultType.Uri,source,width:2400});state.photo=photo;$('photo').src=photo.webPath;$('photo').style.display='block';$('ocrBtn').disabled=!photo.path;setStatus('사진 촬영 완료. 숫자 인식을 실행하세요.')}
  catch(e){setStatus(e?.message?'사진을 가져오지 못했습니다: '+e.message:'사진 촬영이 취소되었습니다.',Boolean(e?.message))}
}
async function recognize(){
  if(!state.photo?.path){setStatus('인식할 사진이 없습니다.',true);return}
  if(!Capacitor.isNativePlatform()){setStatus('ML Kit OCR은 Android 앱에서 동작합니다. APK에서 테스트하세요.',true);return}
  $('ocrBtn').disabled=true;setStatus('휴대폰 내부에서 숫자를 인식하고 있습니다...');
  try{const result=await TextRecognition.processImage({path:state.photo.path,script:Script.Latin});const candidate=candidateFromText(result);if(!candidate){setStatus('숫자를 찾지 못했습니다. 숫자를 직접 입력하세요.',true);return}$('reading').value=candidate;setStatus(`인식 후보: ${candidate} — 표시창과 대조한 뒤 저장하세요.`,true)}
  catch(e){setStatus('OCR 처리 실패: '+(e?.message||'직접 입력해 주세요.'),true)}finally{$('ocrBtn').disabled=false}
}
function saveReading(){
  const value=cleanDigits($('reading').value);if(!value){setStatus('검침 숫자를 입력하세요.',true);return}
  const old=currentRecord()[state.meter];if(old&&old!==value&&!confirm(`기존 값 ${old}을 ${value}(으)로 변경할까요?`))return;
  state.records[roomKey()]={...currentRecord(),dong:state.dong,ho:currentRoom().ho,[state.meter]:value,updatedAt:new Date().toISOString()};persist();render();setStatus(`${state.dong}동 ${currentRoom().ho}호 ${METERS.find(m=>m.id===state.meter).label} 저장 완료`);
}
function moveRoom(delta){const rooms=buildRooms();state.roomIdx=Math.max(0,Math.min(rooms.length-1,state.roomIdx+delta));state.photo=null;$('photo').style.display='none';$('ocrBtn').disabled=true;render()}
$('app').innerHTML=`
<main class="app"><header class="top"><h1>아파트 계량기 검침</h1>
<div class="selectors"><div class="field"><label for="dong">동 선택</label><select id="dong">${Object.keys(DONGS).map(d=>`<option value="${d}">${d}동</option>`).join('')}</select></div>
<div class="field" id="lineField"><label for="line">라인</label><select id="line"><option value="12">1·2라인</option><option value="34">3·4라인</option></select></div></div>
<div class="roomnav"><button id="prevRoom" type="button">◀ 이전 세대</button><div><div class="room" id="room"></div><div class="room-meta" id="roomMeta"></div></div><button id="nextRoom" type="button">다음 세대 ▶</button></div></header>
<nav class="meter-tabs">${METERS.map(m=>`<button type="button" data-meter="${m.id}">${m.label}</button>`).join('')}</nav>
<section class="card"><img id="photo" class="photo" alt="촬영한 계량기 사진" /><p class="hint">계량기 숫자 표시창이 화면 중앙에 오도록 가까이 촬영하세요. 인식된 숫자는 자동 확정되지 않습니다.</p>
<div class="actions"><button class="primary" id="camera" type="button">카메라 촬영</button><button id="gallery" type="button">사진 선택</button></div>
<div class="actions"><button id="ocrBtn" type="button" disabled>숫자 인식 (기기 내 처리)</button><button id="clearPhoto" type="button">사진 지우기</button></div></section>
<section class="card reading"><label for="reading">검침 지침 (숫자 확인 후 저장)</label><input id="reading" inputmode="numeric" autocomplete="off" placeholder="숫자 입력" /><button class="save" id="save" type="button">검침값 저장</button>
<div class="compare" style="margin-top:12px"><div><small>전월 검침</small><strong id="previous">—</strong></div><div><small>사용량 차이</small><strong id="difference">—</strong></div></div><div id="status" class="status" role="status">검침할 동·호수와 계량기 종류를 선택하세요.</div></section>
<section class="card"><strong>저장된 검침 내역</strong><table class="records"><thead><tr><th>세대</th><th>난방</th><th>온수</th><th>냉수</th></tr></thead><tbody id="recordRows"></tbody></table></section>
<p class="footer">현재 검침값은 이 휴대폰에 임시 저장됩니다. 서버·Dropbox 동기화는 다음 단계에서 연결합니다.</p></main>`;
$('dong').addEventListener('change',e=>{state.dong=e.target.value;state.line='12';state.roomIdx=0;render()});
$('line').addEventListener('change',e=>{state.line=e.target.value;state.roomIdx=0;render()});
$('prevRoom').addEventListener('click',()=>moveRoom(-1));$('nextRoom').addEventListener('click',()=>moveRoom(1));
document.querySelectorAll('[data-meter]').forEach(b=>b.addEventListener('click',()=>{state.meter=b.dataset.meter;render()}));
$('camera').addEventListener('click',()=>takePhoto(CameraSource.Camera));$('gallery').addEventListener('click',()=>takePhoto(CameraSource.Photos));
$('ocrBtn').addEventListener('click',recognize);$('clearPhoto').addEventListener('click',()=>{state.photo=null;$('photo').removeAttribute('src');$('photo').style.display='none';$('ocrBtn').disabled=true;setStatus('사진을 지웠습니다.')});
$('reading').addEventListener('input',e=>{e.target.value=cleanDigits(e.target.value)});$('save').addEventListener('click',saveReading);render();
