const STORAGE_ACCOUNTS = "facewave_accounts_v3";
const STORAGE_ACTIVE_NAME = "facewave_active_name_v3";
const STORAGE_FRIENDS = "facewave_friends_v3";
const STORAGE_REQUESTS = "facewave_requests_v3";
const STORAGE_CHATS = "facewave_chats_v3";
const LOBBY_PEER_ID = "facewave-lobby-hub-v3";

const DEFAULT_AVATAR = "https://via.placeholder.com/300x360?text=Perfil";

let accounts = JSON.parse(localStorage.getItem(STORAGE_ACCOUNTS) || "{}");
let activeNameLower = localStorage.getItem(STORAGE_ACTIVE_NAME) || "";
let me = activeNameLower && accounts[activeNameLower] ? accounts[activeNameLower] : null;

let friends = JSON.parse(localStorage.getItem(STORAGE_FRIENDS) || "[]");
let requests = JSON.parse(localStorage.getItem(STORAGE_REQUESTS) || "[]");
let chats = JSON.parse(localStorage.getItem(STORAGE_CHATS) || "{}");

let peer = null;
let lobbyConn = null;
let discoveredUsers = {};
let peerDataConns = {};
let liveViewersMap = {};
let isLiveBroadcasting = false;
let activeCall = null;
let callStream = null;
let liveStream = null;
let pendingAlbumDataUrl = "";

function setTopStatus(text) {
  const el = document.getElementById("topStatus");
  if (el) el.textContent = text;
}

function generateRandomPasskey() {
  const words = ["SOL", "LUA", "VELOZ", "ONDA", "RAIO", "ESTRELA", "ROTA", "NOVA"];
  const w = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${w}-${num}`;
}

function persistAll() {
  if (me && me.name) {
    accounts[me.name.trim().toLowerCase()] = me;
    activeNameLower = me.name.trim().toLowerCase();
    localStorage.setItem(STORAGE_ACTIVE_NAME, activeNameLower);
  }
  localStorage.setItem(STORAGE_ACCOUNTS, JSON.stringify(accounts));
  localStorage.setItem(STORAGE_FRIENDS, JSON.stringify(friends));
  localStorage.setItem(STORAGE_REQUESTS, JSON.stringify(requests));
  localStorage.setItem(STORAGE_CHATS, JSON.stringify(chats));
}

function esc(v = "") {
  return String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function isNameTaken(candidateName, ignoreCurrentName = "") {
  const clean = candidateName.trim().toLowerCase();
  const ignore = ignoreCurrentName.trim().toLowerCase();
  if (!clean) return false;
  if (clean !== ignore && accounts[clean]) return true;
  return Object.values(discoveredUsers).some(
    (u) => (u.name || "").trim().toLowerCase() === clean && u.peerId !== me?.peerId
  );
}

function readMediaFile(inputEl, onDone) {
  const file = inputEl.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => onDone(reader.result, file.type);
  reader.readAsDataURL(file);
}

// Inicialização imediata do campo de palavra-chave e status superior
const regPasskeyInput = document.getElementById("regPasskey");
regPasskeyInput.readOnly = false;
regPasskeyInput.disabled = false;
if (!regPasskeyInput.value.trim()) {
  regPasskeyInput.value = generateRandomPasskey();
}

setTopStatus(
  me ? `${me.name} • ${me.status === "online" ? "Online" : "Offline"}` : "Pronto para cadastrar"
);

document.getElementById("btnGenPasskey").addEventListener("click", () => {
  regPasskeyInput.value = generateRandomPasskey();
  regPasskeyInput.focus();
});

// Alternar entre Cadastro e Login
document.getElementById("modeRegisterTab").addEventListener("click", () => {
  document.getElementById("registerForm").classList.remove("hidden");
  document.getElementById("loginForm").classList.add("hidden");
  document.getElementById("modeRegisterTab").className = "blue";
  document.getElementById("modeLoginTab").className = "gray";
});

document.getElementById("modeLoginTab").addEventListener("click", () => {
  document.getElementById("loginForm").classList.remove("hidden");
  document.getElementById("registerForm").classList.add("hidden");
  document.getElementById("modeLoginTab").className = "blue";
  document.getElementById("modeRegisterTab").className = "gray";
});

document.getElementById("regPhotoFile").addEventListener("change", (e) => {
  readMediaFile(e.target, (dataUrl) => {
    document.getElementById("regPhotoUrl").value = dataUrl;
  });
});

// Novo Cadastro
document.getElementById("btnCreateProfile").addEventListener("click", () => {
  const nameVal = document.getElementById("regName").value.trim();
  const passkeyVal = regPasskeyInput.value.trim();

  if (!nameVal) {
    document.getElementById("regFeedback").textContent = "Digite seu nome.";
    return;
  }
  if (isNameTaken(nameVal)) {
    document.getElementById("regFeedback").textContent = "Esse nome já existe. Escolha outro nome único.";
    return;
  }

  me = {
    id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    peerId: null,
    name: nameVal,
    passkey: passkeyVal || generateRandomPasskey(),
    city: document.getElementById("regCity").value.trim() || "Global",
    photo: document.getElementById("regPhotoUrl").value.trim() || DEFAULT_AVATAR,
    status: document.getElementById("regStatus").value || "online",
    bio: document.getElementById("regBio").value.trim(),
    album: []
  };

  persistAll();
  enterMainApp();
});

// Login de conta já cadastrada
document.getElementById("btnDoLogin").addEventListener("click", () => {
  const nameVal = document.getElementById("loginName").value.trim();
  const keyVal = document.getElementById("loginPasskey").value.trim();
  const found = accounts[nameVal.toLowerCase()];

  if (!found || found.passkey !== keyVal) {
    document.getElementById("loginFeedback").textContent = "Nome ou palavra-chave inválidos.";
    return;
  }

  me = { ...found, status: "online" };
  persistAll();
  enterMainApp();
});

// Desativar / Sair da sessão atual
document.getElementById("btnDeactivateAccount").addEventListener("click", () => {
  if (!me) return;
  me.status = "offline";
  persistAll();
  broadcastPresence();
  localStorage.removeItem(STORAGE_ACTIVE_NAME);
  me = null;
  document.getElementById("mainApp").classList.add("hidden");
  document.getElementById("btnDeactivateAccount").classList.add("hidden");
  document.getElementById("authGateBox").classList.remove("hidden");
  setTopStatus("Pronto para cadastrar");
  regPasskeyInput.value = generateRandomPasskey();
});

function enterMainApp() {
  document.getElementById("authGateBox").classList.add("hidden");
  document.getElementById("mainApp").classList.remove("hidden");
  document.getElementById("btnDeactivateAccount").classList.remove("hidden");
  syncProfileInputs();
  renderDailyNews();
  initPeerNetwork();
  renderAll();
}

function syncProfileInputs() {
  if (!me) return;
  document.getElementById("editName").value = me.name;
  document.getElementById("editCity").value = me.city;
  document.getElementById("editPhotoUrl").value = me.photo?.startsWith("data:") ? "" : (me.photo || "");
  document.getElementById("editStatus").value = me.status;
  document.getElementById("editBio").value = me.bio || "";
  document.getElementById("myPasskeyView").textContent = me.passkey;
}

function renderMyProfilePreview() {
  if (!me) return;
  const isOnline = me.status === "online" && (!peer || !peer.disconnected);
  document.getElementById("myPreviewImg").src = me.photo || DEFAULT_AVATAR;
  document.getElementById("myPreviewName").textContent = me.name;
  document.getElementById("myPreviewCity").textContent = me.city;
  document.getElementById("myPreviewBio").textContent = me.bio || "";

  const badge = document.getElementById("myPreviewBadge");
  badge.classList.toggle("online", isOnline);
  badge.classList.toggle("offline", !isOnline);
  document.getElementById("myPreviewStatusLabel").textContent = isOnline ? "Online" : "Offline";
  setTopStatus(`${me.name} • ${isOnline ? "Online" : "Offline"}`);
}

document.getElementById("editPhotoFile").addEventListener("change", (e) => {
  readMediaFile(e.target, (dataUrl) => {
    document.getElementById("editPhotoUrl").value = dataUrl;
    me.photo = dataUrl;
    persistAll();
    renderMyProfilePreview();
  });
});

document.getElementById("btnUpdateProfile").addEventListener("click", () => {
  if (!me) return;
  const newName = document.getElementById("editName").value.trim();
  if (!newName) return;
  if (isNameTaken(newName, me.name)) {
    document.getElementById("editFeedback").textContent = "Nome já em uso por outro perfil.";
    return;
  }

  const oldKey = me.name.trim().toLowerCase();
  if (oldKey !== newName.toLowerCase()) {
    delete accounts[oldKey];
  }

  me.name = newName;
  me.city = document.getElementById("editCity").value.trim() || "Global";
  const photoVal = document.getElementById("editPhotoUrl").value.trim();
  if (photoVal) me.photo = photoVal;
  me.status = document.getElementById("editStatus").value;
  me.bio = document.getElementById("editBio").value.trim();

  persistAll();
  renderMyProfilePreview();
  broadcastPresence();
  renderUsersFeed();
  document.getElementById("editFeedback").textContent = "Perfil atualizado!";
});

// Álbum de Fotos e Vídeos
document.getElementById("albumMediaFile").addEventListener("change", (e) => {
  readMediaFile(e.target, (dataUrl, mimeType) => {
    pendingAlbumDataUrl = dataUrl;
    document.getElementById("albumMediaUrl").value = dataUrl;
    if (mimeType.startsWith("video/")) {
      document.getElementById("albumMediaType").value = "video";
    } else if (mimeType.startsWith("image/")) {
      document.getElementById("albumMediaType").value = "image";
    }
  });
});

document.getElementById("btnAddAlbumMedia").addEventListener("click", () => {
  if (!me) return;
  const type = document.getElementById("albumMediaType").value;
  const src = document.getElementById("albumMediaUrl").value.trim() || pendingAlbumDataUrl;
  const caption = document.getElementById("albumCaption").value.trim();
  if (!src) return;

  me.album = me.album || [];
  me.album.unshift({ id: String(Date.now()), type, src, caption });
  pendingAlbumDataUrl = "";
  document.getElementById("albumMediaUrl").value = "";
  document.getElementById("albumMediaFile").value = "";
  document.getElementById("albumCaption").value = "";

  persistAll();
  renderAlbum();
});

function renderAlbum() {
  const grid = document.getElementById("myAlbumGrid");
  const items = me?.album || [];
  if (!items.length) {
    grid.innerHTML = `<p class="muted">Nenhuma foto ou vídeo no álbum ainda.</p>`;
    return;
  }
  grid.innerHTML = items.map((item) => `
    <div class="album-item">
      ${item.type === "video"
        ? `<video src="${esc(item.src)}" controls playsinline></video>`
        : `<img src="${esc(item.src)}" alt="${esc(item.caption || "Foto do álbum")}" />`
      }
      <div class="muted" style="margin-top:5px;">${esc(item.caption || "")}</div>
    </div>
  `).join("");
}

// 4 abas principais
const tabs = [
  { btn: "tabUsers", sec: "sectionUsers" },
  { btn: "tabLive", sec: "sectionLive" },
  { btn: "tabNews", sec: "sectionNews" },
  { btn: "tabMyProfile", sec: "sectionMyProfile" }
];

tabs.forEach(({ btn, sec }) => {
  document.getElementById(btn).addEventListener("click", () => {
    tabs.forEach(({ btn: b, sec: s }) => {
      document.getElementById(b).classList.toggle("active", b === btn);
      document.getElementById(s).classList.toggle("hidden", s !== sec);
    });
  });
});

// Feed de notícias diárias
function renderDailyNews() {
  const now = new Date();
  const dateStr = now.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
  document.getElementById("newsDateLabel").textContent = `Atualizado em ${dateStr}`;

  const baseTopics = [
    { title: "Conexões globais em tempo real", body: "Perfis online aparecem com selo verde e chamada de vídeo direta pela foto." },
    { title: "Comunidade e chamadas sem cobrança", body: "Converse no Messenger, envie pedidos de amizade e faça lives abertas." },
    { title: "Dica do dia para sua transmissão", body: "Use boa iluminação frontal e teste o microfone antes de iniciar a live." },
    { title: "Acesso com palavra-chave", body: "Guarde a sua palavra-chave para entrar novamente quando desativar ou sair." }
  ];

  const daySeed = now.getFullYear() * 1000 + Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
  const rotated = [...baseTopics.slice(daySeed % baseTopics.length), ...baseTopics.slice(0, daySeed % baseTopics.length)];

  document.getElementById("dailyNewsFeed").innerHTML = rotated.map((n, idx) => `
    <div class="news-card">
      <strong>${idx + 1}. ${esc(n.title)}</strong>
      <p class="muted" style="margin:6px 0 0;">${esc(n.body)}</p>
    </div>
  `).join("");
}

// Rede PeerJS
function initPeerNetwork() {
  if (peer || typeof Peer === "undefined") return;
  peer = new Peer();

  peer.on("open", (id) => {
    if (!me) return;
    me.peerId = id;
    persistAll();
    renderMyProfilePreview();
    connectToLobby();
  });

  peer.on("error", () => {
    renderMyProfilePreview();
  });

  peer.on("connection", (conn) => {
    bindDataConnection(conn);
  });

  peer.on("call", async (call) => {
    try {
      callStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      showCallPanel("Chamada recebida de " + (call.metadata?.name || "contato"));
      document.getElementById("callLocalVideo").srcObject = callStream;
      activeCall = call;
      call.answer(callStream);
      call.on("stream", (remoteStream) => {
        document.getElementById("callRemoteVideo").srcObject = remoteStream;
      });
    } catch (err) {
      alert("Erro ao aceder à câmara/microfone: " + err.message);
    }
  });
}

function connectToLobby() {
  if (!peer || !me?.peerId) return;
  lobbyConn = peer.connect(LOBBY_PEER_ID);

  lobbyConn.on("open", () => {
    lobbyConn.send({ type: "register", user: publicProfilePayload() });
    lobbyConn.send({ type: "get_list" });
  });

  lobbyConn.on("data", (msg) => {
    if (msg?.type === "user_list" && Array.isArray(msg.users)) {
      msg.users.forEach((u) => {
        if (u.peerId && u.peerId !== me.peerId) {
          discoveredUsers[u.peerId] = u;
        }
      });
      renderAll();
    }
  });
}

function publicProfilePayload() {
  return {
    id: me.id,
    peerId: me.peerId,
    name: me.name,
    city: me.city,
    photo: me.photo,
    status: me.status,
    bio: me.bio
  };
}

function broadcastPresence() {
  if (!me?.peerId) return;
  const payload = publicProfilePayload();
  if (lobbyConn && lobbyConn.open) {
    lobbyConn.send({ type: "register", user: payload });
  }
  Object.values(peerDataConns).forEach((conn) => {
    if (conn.open) conn.send({ type: "presence", user: payload });
  });
}

function getOrConnectPeer(targetPeerId, onReady) {
  if (!peer || !targetPeerId || targetPeerId === me?.peerId) return;
  const existing = peerDataConns[targetPeerId];
  if (existing && existing.open) {
    onReady(existing);
    return;
  }
  const conn = peer.connect(targetPeerId, { metadata: { name: me.name } });
  bindDataConnection(conn, onReady);
}

function bindDataConnection(conn, onReady) {
  peerDataConns[conn.peer] = conn;

  conn.on("open", () => {
    if (me) conn.send({ type: "presence", user: publicProfilePayload() });
    if (onReady) onReady(conn);
  });

  conn.on("data", (data) => {
    if (!data?.type) return;

    if (data.type === "presence" && data.user?.peerId) {
      discoveredUsers[data.user.peerId] = data.user;
      renderAll();
    } else if (data.type === "live_join" && data.viewerPeerId) {
      liveViewersMap[data.viewerPeerId] = { peerId: data.viewerPeerId, name: data.viewerName || "Espetador" };
      renderLiveViewers();
    } else if (data.type === "live_leave" && data.viewerPeerId) {
      delete liveViewersMap[data.viewerPeerId];
      renderLiveViewers();
    } else if (data.type === "friend_request") {
      if (!requests.some((r) => r.peerId === data.from.peerId)) {
        requests.push(data.from);
        persistAll();
        renderFriendRequests();
      }
    } else if (data.type === "friend_accept") {
      if (!friends.some((f) => f.peerId === data.from.peerId)) {
        friends.push(data.from);
        persistAll();
        renderAll();
      }
    } else if (data.type === "chat_msg") {
      const key = data.fromPeerId;
      chats[key] = chats[key] || [];
      chats[key].push({ sender: data.fromName || "Amigo", text: data.text });
      persistAll();
      if (document.getElementById("messengerTarget").value === key) {
        renderMessengerThread(key);
      }
    }
  });
}

// Live
document.getElementById("btnStartLive").addEventListener("click", async () => {
  try {
    liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    document.getElementById("liveVideo").srcObject = liveStream;
    isLiveBroadcasting = true;
    if (me?.peerId) {
      liveViewersMap[me.peerId] = { peerId: me.peerId, name: `${me.name} (Host)` };
    }
    renderLiveViewers();
    document.getElementById("liveInfo").textContent = "Está ao vivo agora!";
  } catch (err) {
    document.getElementById("liveInfo").textContent = "Erro ao abrir câmara: " + err.message;
  }
});

document.getElementById("btnStopLive").addEventListener("click", () => {
  if (liveStream) {
    liveStream.getTracks().forEach((t) => t.stop());
    liveStream = null;
  }
  isLiveBroadcasting = false;
  liveViewersMap = {};
  document.getElementById("liveVideo").srcObject = null;
  document.getElementById("liveInfo").textContent = "Live encerrada.";
  renderLiveViewers();
});

document.getElementById("viewerLimitSelect").addEventListener("change", renderLiveViewers);

function renderLiveViewers() {
  const viewers = Object.values(liveViewersMap);
  document.getElementById("viewerCountNumber").textContent = String(viewers.length);

  const limitVal = document.getElementById("viewerLimitSelect").value;
  const visibleViewers = limitVal === "all" ? viewers : viewers.slice(0, Number(limitVal));

  const ul = document.getElementById("liveViewersList");
  if (!visibleViewers.length) {
    ul.innerHTML = `<li class="muted">${isLiveBroadcasting ? "A aguardar espetadores..." : "Sem espetadores no momento."}</li>`;
    return;
  }
  ul.innerHTML = visibleViewers.map((v) => `<li class="viewer-pill">👤 ${esc(v.name)}</li>`).join("");
}

// Amizade, Vídeo Direto e Messenger
function renderFriendRequests() {
  const box = document.getElementById("friendRequestsList");
  if (!requests.length) {
    box.textContent = "Nenhum pedido pendente.";
    return;
  }
  box.innerHTML = requests.map((req) => `
    <div style="margin-bottom:6px;">
      <strong>${esc(req.name)}</strong> (${esc(req.city)}) quer adicioná-lo(a).
      <button type="button" class="action" style="margin:0 4px; padding:5px 10px;" onclick="acceptFriend('${esc(req.peerId)}')">Aceitar</button>
    </div>
  `).join("");
}

window.acceptFriend = (reqPeerId) => {
  const reqUser = requests.find((r) => r.peerId === reqPeerId) || discoveredUsers[reqPeerId];
  if (!reqUser) return;
  if (!friends.some((f) => f.peerId === reqUser.peerId)) {
    friends.push(reqUser);
  }
  requests = requests.filter((r) => r.peerId !== reqPeerId);
  persistAll();
  getOrConnectPeer(reqUser.peerId, (conn) => {
    conn.send({ type: "friend_accept", from: publicProfilePayload() });
  });
  renderAll();
};

window.sendFriendRequest = (targetPeerId) => {
  const target = discoveredUsers[targetPeerId];
  if (!target) return;
  getOrConnectPeer(targetPeerId, (conn) => {
    conn.send({ type: "friend_request", from: publicProfilePayload() });
    alert("Pedido de amizade enviado para " + target.name + "!");
  });
};

window.directVideoCall = async (targetPeerId) => {
  const target = discoveredUsers[targetPeerId];
  if (!peer || !targetPeerId) return;
  try {
    callStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    showCallPanel("A ligar para " + (target?.name || "utilizador") + "...");
    document.getElementById("callLocalVideo").srcObject = callStream;
    const call = peer.call(targetPeerId, callStream, { metadata: { name: me.name } });
    activeCall = call;
    call.on("stream", (remoteStream) => {
      document.getElementById("callRemoteVideo").srcObject = remoteStream;
      document.getElementById("callStatusText").textContent = "Em chamada com " + (target?.name || "utilizador");
    });
  } catch (err) {
    alert("Erro ao iniciar chamada de vídeo: " + err.message);
  }
};

window.openMessengerWith = (targetPeerId) => {
  const select = document.getElementById("messengerTarget");
  select.value = targetPeerId;
  renderMessengerThread(targetPeerId);
  document.getElementById("messengerPanel").scrollIntoView({ behavior: "smooth" });
};

function renderUsersFeed() {
  const feed = document.getElementById("usersFeed");
  const list = Object.values(discoveredUsers);

  if (!list.length) {
    feed.innerHTML = `<p class="muted">Nenhum outro utilizador ligado agora. Abra o link noutro dispositivo ou separador para testar.</p>`;
    return;
  }

  feed.innerHTML = list.map((u) => {
    const isOnline = u.status === "online";
    const isFriend = friends.some((f) => f.peerId === u.peerId);
    return `
      <div class="user-card">
        <div class="photo-stage">
          <img src="${esc(u.photo || DEFAULT_AVATAR)}" alt="${esc(u.name)}" />
          <span class="status-tag ${isOnline ? "online" : "offline"}">
            <span class="dot"></span>${isOnline ? "Online" : "Offline"}
          </span>
          <button
            type="button"
            class="cam-call-btn"
            title="Ligar por vídeo"
            ${!isOnline ? "disabled" : ""}
            onclick="directVideoCall('${esc(u.peerId)}')"
          >📷</button>
        </div>
        <div class="card-info">
          <strong>${esc(u.name)}</strong>
          <div class="muted">${esc(u.city || "Global")}</div>
          <p class="muted" style="margin:5px 0 0;">${esc(u.bio || "")}</p>
        </div>
        <div class="card-btns">
          <button
            type="button"
            class="${isFriend ? "gray" : "blue"}"
            onclick="sendFriendRequest('${esc(u.peerId)}')"
          >${isFriend ? "Amigos" : "Adicionar"}</button>
          <button
            type="button"
            class="gray"
            onclick="openMessengerWith('${esc(u.peerId)}')"
          >Messenger</button>
        </div>
      </div>
    `;
  }).join("");
}

function showCallPanel(statusLabel) {
  document.getElementById("callPanel").classList.remove("hidden");
  document.getElementById("callStatusText").textContent = statusLabel;
}

document.getElementById("btnEndCall").addEventListener("click", () => {
  if (activeCall) activeCall.close();
  if (callStream) {
    callStream.getTracks().forEach((t) => t.stop());
    callStream = null;
  }
  document.getElementById("callLocalVideo").srcObject = null;
  document.getElementById("callRemoteVideo").srcObject = null;
  document.getElementById("callPanel").classList.add("hidden");
});

function renderMessengerSelect() {
  const select = document.getElementById("messengerTarget");
  const currentVal = select.value;
  const combined = [...friends, ...Object.values(discoveredUsers)];
  const uniqueMap = new Map();
  combined.forEach((u) => {
    if (u?.peerId && u.peerId !== me?.peerId) uniqueMap.set(u.peerId, u);
  });

  select.innerHTML = `<option value="">Selecione um contacto...</option>` +
    Array.from(uniqueMap.values()).map((u) =>
      `<option value="${esc(u.peerId)}">${esc(u.name)} (${u.status === "online" ? "Online" : "Offline"})</option>`
    ).join("");

  if (currentVal && uniqueMap.has(currentVal)) {
    select.value = currentVal;
  }
}

function renderMessengerThread(targetPeerId) {
  const box = document.getElementById("messengerMessages");
  const list = chats[targetPeerId] || [];
  if (!list.length) {
    box.innerHTML = `<div class="muted">Sem mensagens ainda. Comece a conversa!</div>`;
    return;
  }
  box.innerHTML = list.map((m) =>
    `<div class="msg-item"><strong>${esc(m.sender)}:</strong> ${esc(m.text)}</div>`
  ).join("");
  box.scrollTop = box.scrollHeight;
}

document.getElementById("messengerTarget").addEventListener("change", (e) => {
  renderMessengerThread(e.target.value);
});

document.getElementById("btnSendMessenger").addEventListener("click", sendMessengerMessage);
document.getElementById("messengerInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendMessengerMessage();
});

function sendMessengerMessage() {
  const targetPeerId = document.getElementById("messengerTarget").value;
  const input = document.getElementById("messengerInput");
  const text = input.value.trim();
  if (!text) return;

  if (!targetPeerId) {
    alert("Escolha alguém no Messenger primeiro.");
    return;
  }

  chats[targetPeerId] = chats[targetPeerId] || [];
  chats[targetPeerId].push({ sender: me.name, text });
  persistAll();
  renderMessengerThread(targetPeerId);

  getOrConnectPeer(targetPeerId, (conn) => {
    conn.send({
      type: "chat_msg",
      fromPeerId: me.peerId,
      fromName: me.name,
      text
    });
  });

  input.value = "";
}

function renderAll() {
  renderMyProfilePreview();
  renderAlbum();
  renderFriendRequests();
  renderUsersFeed();
  renderLiveViewers();
  renderMessengerSelect();
}

if (me) {
  enterMainApp();
}

