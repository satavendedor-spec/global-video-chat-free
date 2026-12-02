const STORAGE_KEY = "global_connect_profile_v1";

const defaultProfile = {
  name: "Visitante",
  country: "Global",
  avatar: "https://via.placeholder.com/300x360?text=Seu+Perfil",
  status: "online",
  bio: ""
};

let profile = loadProfile();
let peer = null;
let dataConn = null;
let activeCall = null;
let localStream = null;

function loadProfile() {
  try {
    return { ...defaultProfile, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
  } catch {
    return { ...defaultProfile };
  }
}

function saveProfileToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

function renderProfile() {
  document.getElementById("inpName").value = profile.name;
  document.getElementById("inpCountry").value = profile.country;
  document.getElementById("inpAvatar").value = profile.avatar.startsWith("data:") ? "" : profile.avatar;
  document.getElementById("inpStatus").value = profile.status;
  document.getElementById("inpBio").value = profile.bio;

  document.getElementById("previewName").textContent = profile.name || "Visitante";
  document.getElementById("previewCountry").textContent = profile.country || "Global";
  document.getElementById("previewBio").textContent = profile.bio || "";
  document.getElementById("previewImg").src = profile.avatar || defaultProfile.avatar;

  const isOnline = profile.status === "online" && peer && !peer.disconnected;
  const badge = document.getElementById("previewBadge");
  const statusText = document.getElementById("previewStatusText");
  badge.classList.toggle("online", isOnline);
  badge.classList.toggle("offline", !isOnline);
  statusText.textContent = isOnline ? "Online" : "Offline";
}

function appendMessage(autor, texto) {
  const box = document.getElementById("chatBox");
  const div = document.createElement("div");
  div.className = "msg";
  div.innerHTML = `<strong>${escapeHtml(autor)}:</strong> ${escapeHtml(texto)}`;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Upload de imagem local convertida em Data URL no perfil
document.getElementById("inpFile").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    profile.avatar = reader.result;
    saveProfileToStorage();
    renderProfile();
  };
  reader.readAsDataURL(file);
});

// Salvar perfil e aplicar status Online / Offline
document.getElementById("btnSave").addEventListener("click", () => {
  profile.name = document.getElementById("inpName").value.trim() || "Visitante";
  profile.country = document.getElementById("inpCountry").value.trim() || "Global";
  const urlVal = document.getElementById("inpAvatar").value.trim();
  if (urlVal) profile.avatar = urlVal;
  profile.status = document.getElementById("inpStatus").value;
  profile.bio = document.getElementById("inpBio").value.trim();

  saveProfileToStorage();

  if (peer) {
    if (profile.status === "offline" && !peer.disconnected) {
      peer.disconnect();
    } else if (profile.status === "online" && peer.disconnected) {
      peer.reconnect();
    }
  }
  renderProfile();
});

// Inicializa PeerJS (sem cadastro)
peer = new Peer();

peer.on("open", (id) => {
  document.getElementById("myPeerId").textContent = id;
  if (profile.status === "offline") {
    peer.disconnect();
  }
  renderProfile();
});

peer.on("disconnected", renderProfile);
peer.on("error", (err) => appendMessage("Sistema", err.message));

// Recebe conexão de chat
peer.on("connection", (conn) => {
  dataConn = conn;
  setupDataConn(dataConn);
});

// Recebe chamada de vídeo
peer.on("call", async (call) => {
  if (profile.status === "offline") return;
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    document.getElementById("localVideo").srcObject = localStream;
    activeCall = call;
    call.answer(localStream);
    call.on("stream", (remoteStream) => {
      document.getElementById("remoteVideo").srcObject = remoteStream;
    });
  } catch (err) {
    appendMessage("Sistema", "Erro ao acessar câmera/microfone: " + err.message);
  }
});

function setupDataConn(conn) {
  conn.on("open", () => appendMessage("Sistema", "Conectado ao chat com " + conn.peer));
  conn.on("data", (payload) => {
    if (payload?.type === "chat") {
      appendMessage(payload.from || conn.peer, payload.text);
    }
  });
}

document.getElementById("btnConnectChat").addEventListener("click", () => {
  const targetId = document.getElementById("remotePeerId").value.trim();
  if (!targetId || !peer) return;
  dataConn = peer.connect(targetId);
  setupDataConn(dataConn);
});

document.getElementById("btnSendMsg").addEventListener("click", sendChat);
document.getElementById("chatInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendChat();
});

function sendChat() {
  const input = document.getElementById("chatInput");
  const text = input.value.trim();
  if (!text) return;
  appendMessage(profile.name, text);
  if (dataConn && dataConn.open) {
    dataConn.send({ type: "chat", from: profile.name, text });
  } else {
    appendMessage("Sistema", "Conecte o chat a um ID primeiro para enviar a outra pessoa.");
  }
  input.value = "";
}

document.getElementById("btnCallVideo").addEventListener("click", async () => {
  const targetId = document.getElementById("remotePeerId").value.trim();
  if (!targetId || !peer) return;
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    document.getElementById("localVideo").srcObject = localStream;
    const call = peer.call(targetId, localStream);
    activeCall = call;
    call.on("stream", (remoteStream) => {
      document.getElementById("remoteVideo").srcObject = remoteStream;
    });
  } catch (err) {
    appendMessage("Sistema", "Erro ao iniciar vídeo: " + err.message);
  }
});

document.getElementById("btnHangup").addEventListener("click", () => {
  if (activeCall) activeCall.close();
  if (localStream) {
    localStream.getTracks().forEach((t) => t.stop());
    localStream = null;
  }
  document.getElementById("localVideo").srcObject = null;
  document.getElementById("remoteVideo").srcObject = null;
});

renderProfile();
                                                         
