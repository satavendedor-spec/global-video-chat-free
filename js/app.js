const STORAGE_ME = "facewave_me_v1";
const STORAGE_FRIENDS = "facewave_friends_v1";
const STORAGE_REQUESTS = "facewave_requests_v1";
const STORAGE_CHATS = "facewave_chats_v1";
const LOBBY_PEER_ID = "facewave-lobby-hub-v1";

const DEFAULT_AVATAR = "https://via.placeholder.com/300x360?text=Perfil";

let me = JSON.parse(localStorage.getItem(STORAGE_ME) || "null");
let friends = JSON.parse(localStorage.getItem(STORAGE_FRIENDS) || "[]");
let requests = JSON.parse(localStorage.getItem(STORAGE_REQUESTS) || "[]");
let chats = JSON.parse(localStorage.getItem(STORAGE_CHATS) || "{}");

let peer = null;
let lobbyConn = null;
let discoveredUsers = {}; // peerId -> perfil
let peerDataConns = {}; // peerId -> DataConnection
let activeCall = null;
let callStream = null;
let liveStream = null;

function persistAll() {
  if (me) localStorage.setItem(STORAGE_ME, JSON.stringify(me));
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

function readImageFile(inputEl, onDone) {
  const file = inputEl.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => onDone(reader.result);
  reader.readAsDataURL(file);
}

// Cadastro inicial do perfil
document.getElementById("regPhotoFile").addEventListener("change", (e) => {
  readImageFile(e.target, (dataUrl) => {
    document.getElementById("regPhotoUrl").value = dataUrl;
  });
});

document.getElementById("btnCreateProfile").addEventListener("click", () => {
  const nameInput = document.getElementById("regName").value.trim();
  if (!nameInput) {
    document.getElementById("regFeedback").textContent = "Digite seu nome antes de salvar.";
    return;
  }

  me = {
    id: me?.id || crypto.randomUUID(),
    peerId: me?.peerId || null,
    name: nameInput,
    city: document.getElementById("regCity").value.trim() || "Global",
    photo: document.getElementById("regPhotoUrl").value.trim() || DEFAULT_AVATAR,
    status: document.getElementById("regStatus").value || "online",
    bio: document.getElementById("regBio").value.trim()
  };

  persistAll();
  enterMainApp();
});

function enterMainApp() {
  document.getElementById("quickRegisterBox").classList.add("hidden");
  document.getElementById("mainApp").classList.remove("hidden");
  syncProfileInputs();
  renderMyProfilePreview();
  initPeerNetwork();
  renderAll();
}

function syncProfileInputs() {
  if (!me) return;
  document.getElementById("editName").value = me.name;
  document.getElementById("editCity").value = me.city;
  document.getElementById("editPhotoUrl").value = me.photo.startsWith("data:") ? "" : me.photo;
  document.getElementById("editStatus").value = me.status;
  document.getElementById("editBio").value = me.bio || "";
}

function renderMyProfilePreview() {
  if (!me) return;
  const isOnline = me.status === "online" && peer && !peer.disconnected;
  document.getElementById("myPreviewImg").src = me.photo || DEFAULT_AVATAR;
  document.getElementById("myPreviewName").textContent = me.name;
  document.getElementById("myPreviewCity").textContent = me.city;
  document.getElementById("myPreviewBio").textContent = me.bio || "";

  const badge = document.getElementById("myPreviewBadge");
  badge.classList.toggle("online", isOnline);
  badge.classList.toggle("offline", !isOnline);
  document.getElementById("myPreviewStatusLabel").textContent = isOnline ? "Online" : "Offline";
  document.getElementById("topStatus").textContent = `${me.name} • ${isOnline ? "Online" : "Offline"}`;
}

// Editar perfil na aba Meu Perfil
document.getElementById("editPhotoFile").addEventListener("change", (e) => {
  readImageFile(e.target, (dataUrl) => {
    document.getElementById("editPhotoUrl").value = dataUrl;
    me.photo = dataUrl;
    persistAll();
    renderMyProfilePreview();
  });
});

document.getElementById("btnUpdateProfile").addEventListener("click", () => {
  if (!me) return;
  const newName = document.getElementById("editName").value.trim();
  if (newName) me.name = newName;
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

// Troca entre os 3 ícones principais
const tabs = [
  { btn: "tabUsers", sec: "sectionUsers" },
  { btn: "tabLive", sec: "sectionLive" },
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

// Rede PeerJS sem cadastro externo para descoberta, amizade, chat e vídeo direto
function initPeerNetwork() {
  if (peer) return;
  peer = new Peer();

  peer.on("open", (id) => {
    me.peerId = id;
    persistAll();
    renderMyProfilePreview();
    connectToLobby();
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
      alert("Não foi possível acessar câmera/microfone: " + err.message);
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

  lobbyConn.on("error", () => {
    // Se este peer assumir o papel de hub da sala, ele também pode responder à lista
    peer.on("connection", (incoming) => {
      incoming.on("data", (data) => {
        if (data?.type === "register" && data.user?.peerId) {
          discoveredUsers[data.user.peerId] = data.user;
          const list = Object.values(discoveredUsers);
          incoming.send({ type: "user_list", users: list });
          renderAll();
        } else if (data?.type === "get_list") {
          incoming.send({ type: "user_list", users: Object.values(discoveredUsers) });
        }
      });
    });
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
  if (!peer || !targetPeerId || targetPeerId === me.peerId) return;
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
    conn.send({ type: "presence", user: publicProfilePayload() });
    if (onReady) onReady(conn);
  });

  conn.on("data", (data) => {
    if (!data?.type) return;

    if (data.type === "presence" && data.user?.peerId) {
      discoveredUsers[data.user.peerId] = data.user;
      renderAll();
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

// Renderizar usuários, pedidos de amizade e botão pequeno de câmera na foto
function renderFriendRequests() {
  const box = document.getElementById("friendRequestsList");
  if (!requests.length) {
    box.textContent = "Nenhuma solicitação pendente.";
    return;
  }
  box.innerHTML = requests.map((req) => `
    <div style="margin-bottom:6px;">
      <strong>${esc(req.name)}</strong> (${esc(req.city)}) quer adicionar você.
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
    alert("Solicitação de amizade enviada para " + target.name + "!");
  });
};

window.directVideoCall = async (targetPeerId) => {
  const target = discoveredUsers[targetPeerId];
  if (!peer || !targetPeerId) return;
  try {
    callStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    showCallPanel("Ligando para " + (target?.name || "usuário") + "...");
    document.getElementById("callLocalVideo").srcObject = callStream;
    const call = peer.call(targetPeerId, callStream, { metadata: { name: me.name } });
    activeCall = call;
    call.on("stream", (remoteStream) => {
      document.getElementById("callRemoteVideo").srcObject = remoteStream;
      document.getElementById("callStatusText").textContent = "Em chamada com " + (target?.name || "usuário");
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
    feed.innerHTML = `<p class="muted">Nenhum outro usuário conectado agora. Abra o link em outro aparelho ou aba para testar.</p>`;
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

// Iniciar / Encerrar Live
document.getElementById("btnStartLive").addEventListener("click", async () => {
  try {
    liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    document.getElementById("liveVideo").srcObject = liveStream;
    document.getElementById("liveInfo").textContent = "Você está ao vivo agora!";
  } catch (err) {
    document.getElementById("liveInfo").textContent = "Erro ao abrir câmera: " + err.message;
  }
});

document.getElementById("btnStopLive").addEventListener("click", () => {
  if (liveStream) {
    liveStream.getTracks().forEach((t) => t.stop());
    liveStream = null;
  }
  document.getElementById("liveVideo").srcObject = null;
  document.getElementById("liveInfo").textContent = "Live encerrada.";
});

// Messenger
function renderMessengerSelect() {
  const select = document.getElementById("messengerTarget");
  const currentVal = select.value;
  const combined = [...friends, ...Object.values(discoveredUsers)];
  const uniqueMap = new Map();
  combined.forEach((u) => {
    if (u?.peerId && u.peerId !== me?.peerId) uniqueMap.set(u.peerId, u);
  });

  select.innerHTML = `<option value="">Selecione um contato...</option>` +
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
    box.innerHTML = `<div class="muted">Nenhuma mensagem ainda. Comece a conversa!</div>`;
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
  renderFriendRequests();
  renderUsersFeed();
  renderMessengerSelect();
}

if (me) {
  enterMainApp();
  }
  
