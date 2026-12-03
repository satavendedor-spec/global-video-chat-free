<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FaceWave — Live, Vídeo & Perfis</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: Arial, sans-serif;
      background: #0d1017;
      color: #f3f4f6;
      margin: 0;
      padding: 0 0 84px 0;
    }
    .app-wrap { max-width: 680px; margin: 0 auto; padding: 10px; }
    .topbar {
      background: linear-gradient(135deg, #1877f2, #0f56b3);
      color: #fff;
      padding: 12px 14px;
      border-radius: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 10px;
    }
    .brand { font-size: 20px; font-weight: bold; letter-spacing: 0.3px; }
    .sub-filters {
      display: flex;
      gap: 14px;
      overflow-x: auto;
      padding: 4px 2px 10px;
      margin-bottom: 6px;
      border-bottom: 1px solid #1f2636;
    }
    .filter-pill {
      background: transparent;
      border: 0;
      color: #94a3b8;
      font-size: 14px;
      font-weight: bold;
      padding: 4px 2px;
      cursor: pointer;
      white-space: nowrap;
      position: relative;
    }
    .filter-pill.active {
      color: #fff;
    }
    .filter-pill.active::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: -4px;
      height: 3px;
      border-radius: 99px;
      background: #1877f2;
    }
    .panel {
      background: #161b26;
      border: 1px solid #252e42;
      border-radius: 14px;
      padding: 14px;
      margin-bottom: 12px;
    }
    .hidden { display: none !important; }
    label { display: block; font-size: 13px; color: #cbd5e1; margin-top: 8px; }
    input, textarea, select {
      width: 100%;
      padding: 10px;
      border-radius: 9px;
      border: 1px solid #303b52;
      background: #0d1017;
      color: #fff;
      margin-top: 4px;
    }
    .key-row { display: flex; gap: 8px; align-items: center; margin-top: 4px; }
    .key-row input { margin-top: 0; flex: 1; }
    button.action {
      padding: 10px 14px;
      border: 0;
      border-radius: 9px;
      font-weight: bold;
      cursor: pointer;
      margin-top: 10px;
      background: #22c55e;
      color: #06130a;
    }
    button.blue { background: #1877f2; color: #fff; }
    button.gray { background: #2c364b; color: #fff; }
    button.red { background: #ef4444; color: #fff; }

    /* GRADE DE 2 COLUNAS ESTILO BIGO LIVE / VITRINE */
    .showcase-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }
    .showcase-card {
      position: relative;
      border-radius: 12px;
      overflow: hidden;
      background: #1a2030;
      border: 1px solid #263047;
    }
    .showcase-photo {
      position: relative;
      width: 100%;
      aspect-ratio: 3 / 4;
      background: #0b0e14;
    }
    .showcase-photo img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .showcase-gradient {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.12) 48%, rgba(0,0,0,0.35) 100%);
      pointer-events: none;
    }
    .status-tag {
      position: absolute;
      top: 7px;
      left: 7px;
      background: rgba(0, 0, 0, 0.72);
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: bold;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .dot { width: 7px; height: 7px; border-radius: 50%; }
    .online .dot { background: #22c55e; }
    .offline .dot { background: #9ca3af; }
    .view-pill {
      position: absolute;
      top: 7px;
      right: 7px;
      background: rgba(0, 0, 0, 0.65);
      padding: 3px 7px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: bold;
      color: #fff;
    }
    .overlay-bottom {
      position: absolute;
      left: 8px;
      right: 46px;
      bottom: 8px;
      z-index: 2;
    }
    .city-chip {
      display: inline-block;
      background: rgba(24, 119, 242, 0.85);
      color: #fff;
      font-size: 10px;
      font-weight: bold;
      padding: 2px 6px;
      border-radius: 6px;
      margin-bottom: 3px;
    }
    .card-title-overlay {
      font-size: 13px;
      font-weight: bold;
      color: #fff;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .card-sub-overlay {
      font-size: 11px;
      color: #e2e8f0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cam-call-btn {
      position: absolute;
      right: 7px;
      bottom: 7px;
      z-index: 3;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 2px solid #fff;
      background: #1877f2;
      color: #fff;
      font-size: 15px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .cam-call-btn:disabled {
      background: #475569;
      opacity: 0.6;
      cursor: not-allowed;
    }
    .card-footer-actions {
      display: flex;
      gap: 4px;
      padding: 6px;
      background: #131824;
    }
    .card-footer-actions button {
      flex: 1;
      padding: 6px 4px;
      font-size: 11px;
      border: 0;
      border-radius: 7px;
      font-weight: bold;
      cursor: pointer;
    }

    /* BARRA INFERIOR FIXA */
    .bottom-nav {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 50;
      background: #131824;
      border-top: 1px solid #263047;
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      align-items: center;
      padding: 6px 4px 8px;
    }
    .bnav-btn {
      background: transparent;
      border: 0;
      color: #94a3b8;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      font-size: 11px;
      font-weight: bold;
      cursor: pointer;
    }
    .bnav-btn.active { color: #3b82f6; }
    .bnav-center {
      width: 46px;
      height: 46px;
      margin: -18px auto 0;
      border-radius: 50%;
      background: linear-gradient(135deg, #22c55e, #1877f2);
      color: #fff;
      border: 3px solid #0d1017;
      font-size: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.5);
    }

    .muted { color: #94a3b8; font-size: 13px; }
    video { width: 100%; max-height: 260px; border-radius: 12px; background: #000; }
    .live-header {
      display: flex; flex-wrap: wrap; justify-content: space-between;
      align-items: center; gap: 10px; margin-bottom: 10px;
    }
    .viewer-badge {
      background: #0d1017; border: 1px solid #2e3b54;
      padding: 6px 12px; border-radius: 999px; font-weight: bold; font-size: 13px;
    }
    .viewer-list {
      list-style: none; padding: 0; margin: 8px 0 0;
      display: flex; flex-wrap: wrap; gap: 6px;
    }
    .viewer-pill {
      background: #0d1017; border: 1px solid #283144;
      padding: 5px 10px; border-radius: 999px; font-size: 12px;
    }
    .album-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      margin-top: 10px;
    }
    .album-item {
      background: #0d1017; border: 1px solid #283144;
      border-radius: 10px; overflow: hidden; padding: 6px;
    }
    .album-item img, .album-item video {
      width: 100%; height: 130px; object-fit: cover; border-radius: 8px;
    }
    .news-card {
      background: #0d1017; border: 1px solid #283144;
      border-radius: 12px; padding: 12px; margin-bottom: 10px;
    }
    .messenger-box {
      height: 210px; overflow-y: auto; background: #0d1017;
      border: 1px solid #283144; border-radius: 10px; padding: 10px; margin: 10px 0;
    }
    .msg-item { margin-bottom: 8px; font-size: 14px; }
    code { background: #0d1017; padding: 2px 6px; border-radius: 6px; color: #86efac; }
  </style>
</head>
<body>
  <div class="app-wrap">
    <div class="topbar">
      <div class="brand">FaceWave</div>
      <div style="display:flex; align-items:center; gap:8px;">
        <small id="topStatus">Pronto para cadastrar</small>
        <button id="btnDeactivateAccount" class="gray hidden" type="button" style="margin:0; padding:6px 10px; border:0; border-radius:8px; cursor:pointer; font-size:11px; font-weight:bold;">Sair</button>
      </div>
    </div>

    <!-- TELA DE CADASTRO ÚNICO OU LOGIN POR PALAVRA-CHAVE -->
    <div id="authGateBox" class="panel">
      <div style="display:flex; gap:8px; margin-bottom:10px;">
        <button id="modeRegisterTab" class="blue" type="button" style="margin:0; padding:8px 12px; border:0; border-radius:8px; font-weight:bold; cursor:pointer;">Novo Cadastro</button>
        <button id="modeLoginTab" class="gray" type="button" style="margin:0; padding:8px 12px; border:0; border-radius:8px; font-weight:bold; cursor:pointer;">Já Sou Cadastrado (Login)</button>
      </div>

      <div id="registerForm">
        <h3 style="margin-top:0;">Criar Perfil Único no FaceWave</h3>
        <p class="muted">Nomes iguais não são permitidos. Guarde sua palavra-chave aleatória para entrar novamente caso desative ou saia.</p>

        <label>Seu Nome Único</label>
        <input id="regName" type="text" placeholder="Ex.: Jean Carlos" autocomplete="off" />

        <label>Palavra-chave aleatória de acesso</label>
        <div class="key-row">
          <input id="regPasskey" type="text" placeholder="Ex.: SOL-4821" autocomplete="off" />
          <button id="btnGenPasskey" type="button" class="gray" style="margin:0; padding:10px 12px; border:0; border-radius:9px; font-weight:bold; cursor:pointer;">Gerar Nova</button>
        </div>

        <label>Cidade / País</label>
        <input id="regCity" type="text" placeholder="Ex.: Joinville, Brasil" />

        <label>Foto de perfil (URL ou arquivo do aparelho)</label>
        <input id="regPhotoUrl" type="url" placeholder="https://..." />
        <input id="regPhotoFile" type="file" accept="image/*" />

        <label>Status sobre a imagem</label>
        <select id="regStatus">
          <option value="online">Online</option>
          <option value="offline">Offline</option>
        </select>

        <label>Bio / Recado</label>
        <textarea id="regBio" rows="2" placeholder="Ex.: Conversas, lives e chamadas de vídeo"></textarea>

        <button id="btnCreateProfile" class="action" type="button">Cadastrar e Entrar</button>
        <p id="regFeedback" class="muted"></p>
      </div>

      <div id="loginForm" class="hidden">
        <h3 style="margin-top:0;">Entrar com Conta Cadastrada</h3>
        <label>Nome do Perfil</label>
        <input id="loginName" type="text" placeholder="Digite seu nome cadastrado" autocomplete="off" />

        <label>Palavra-chave</label>
        <input id="loginPasskey" type="text" placeholder="Digite sua palavra-chave" autocomplete="off" />

        <button id="btnDoLogin" class="action" type="button">Entrar</button>
        <p id="loginFeedback" class="muted"></p>
      </div>
    </div>

    <!-- APP PRINCIPAL -->
    <div id="mainApp" class="hidden">
      <!-- 1. VITRINE DE PERFIS DE USUÁRIOS (GRADE 2 COLUNAS IGUAL À IMAGEM) -->
      <div id="sectionUsers">
        <div class="sub-filters">
          <button type="button" class="filter-pill active" data-filter="all">Popular</button>
          <button type="button" class="filter-pill" data-filter="online">Online agora</button>
          <button type="button" class="filter-pill" data-filter="friends">Amigos</button>
          <button type="button" class="filter-pill" data-filter="global">Explorar</button>
        </div>

        <div id="friendRequestsBox" class="panel hidden" style="padding:10px; margin-bottom:10px;">
          <strong>Solicitações de Amizade Recebidas:</strong>
          <div id="friendRequestsList" class="muted" style="margin-top:6px;"></div>
        </div>

        <div id="usersFeed" class="showcase-grid"></div>
      </div>

      <!-- 2. INICIAR LIVE -->
      <div id="sectionLive" class="panel hidden">
        <div class="live-header">
          <h3 style="margin:0;">Iniciar Live</h3>
          <div class="viewer-badge">👁️ <span id="viewerCountNumber">0</span> assistindo</div>
        </div>

        <video id="liveVideo" autoplay muted playsinline></video>
        <div>
          <button id="btnStartLive" class="action" type="button">Começar Live</button>
          <button id="btnStopLive" class="red action" type="button">Encerrar Live</button>
        </div>
        <p id="liveInfo" class="muted">Live desligada.</p>

        <div style="margin-top:14px; padding-top:12px; border-top:1px solid #283144;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <strong>Pessoas assistindo a Live</strong>
            <div style="width:180px;">
              <label style="margin-top:0;">Limite na lista:</label>
              <select id="viewerLimitSelect" style="margin-top:2px; padding:6px;">
                <option value="5">Mostrar até 5</option>
                <option value="10" selected>Mostrar até 10</option>
                <option value="20">Mostrar até 20</option>
                <option value="all">Mostrar todos</option>
              </select>
            </div>
          </div>
          <ul id="liveViewersList" class="viewer-list"></ul>
        </div>
      </div>

      <!-- 3. FEED DE NOTÍCIAS DIÁRIAS -->
      <div id="sectionNews" class="panel hidden">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <h3 style="margin:0;">Feed de Notícias Diárias</h3>
          <span id="newsDateLabel" class="muted"></span>
        </div>
        <p class="muted">Atualização diária automática.</p>
        <div id="dailyNewsFeed"></div>
      </div>

      <!-- 4. MESSENGER -->
      <div id="sectionMessenger" class="panel hidden">
        <h3 style="margin-top:0;">Messenger</h3>
        <label>Conversar com:</label>
        <select id="messengerTarget">
          <option value="">Selecione um amigo ou usuário online...</option>
        </select>

        <div id="messengerMessages" class="messenger-box"></div>

        <div style="display:flex; gap:8px;">
          <input id="messengerInput" type="text" placeholder="Escreva uma mensagem no Messenger..." style="margin-top:0;" />
          <button id="btnSendMessenger" class="blue" type="button" style="margin-top:0; border:0; border-radius:9px; padding:0 16px; font-weight:bold; cursor:pointer;">Enviar</button>
        </div>
      </div>

      <!-- 5. MEU PERFIL + ÁLBUM DE FOTOS E VÍDEOS -->
      <div id="sectionMyProfile" class="panel hidden">
        <h3 style="margin-top:0;">Meu Perfil</h3>
        <div class="showcase-card" style="max-width:220px; margin-bottom:12px;">
          <div class="showcase-photo">
            <img id="myPreviewImg" src="https://via.placeholder.com/300x400?text=Perfil" alt="Meu perfil" />
            <div class="showcase-gradient"></div>
            <span id="myPreviewBadge" class="status-tag online">
              <span class="dot"></span><span id="myPreviewStatusLabel">Online</span>
            </span>
            <div class="overlay-bottom">
              <span id="myPreviewCity" class="city-chip">Global</span>
              <div id="myPreviewName" class="card-title-overlay">Sem nome</div>
              <div id="myPreviewBio" class="card-sub-overlay"></div>
            </div>
          </div>
        </div>
        <p class="muted" style="font-size:12px;">Sua palavra-chave de login: <code id="myPasskeyView"></code></p>

        <label>Nome Único</label>
        <input id="editName" type="text" />

        <label>Cidade / País</label>
        <input id="editCity" type="text" />

        <label>URL da foto ou escolher arquivo</label>
        <input id="editPhotoUrl" type="url" placeholder="https://..." />
        <input id="editPhotoFile" type="file" accept="image/*" />

        <label>Status sobre a imagem</label>
        <select id="editStatus">
          <option value="online">Online</option>
          <option value="offline">Offline</option>
        </select>

        <label>Bio</label>
        <textarea id="editBio" rows="2"></textarea>

        <button id="btnUpdateProfile" class="action" type="button">Atualizar Meu Perfil</button>
        <span id="editFeedback" class="muted" style="margin-left:10px;"></span>

        <!-- ÁLBUM DE FOTOS E VÍDEOS -->
        <div style="margin-top:20px; padding-top:14px; border-top:1px solid #283144;">
          <h4 style="margin:0 0 6px;">Meu Álbum de Fotos e Vídeos</h4>
          <p class="muted">Adicione fotos ou vídeos por link ou arquivo do aparelho.</p>

          <label>Tipo de mídia</label>
          <select id="albumMediaType">
            <option value="image">Foto</option>
            <option value="video">Vídeo</option>
          </select>

          <label>Link da foto/vídeo ou escolha arquivo</label>
          <input id="albumMediaUrl" type="url" placeholder="https://..." />
          <input id="albumMediaFile" type="file" accept="image/*,video/*" />

          <label>Legenda (opcional)</label>
          <input id="albumCaption" type="text" placeholder="Ex.: Dia especial ou gravação" />

          <button id="btnAddAlbumMedia" type="button" class="blue" style="margin-top:10px; padding:10px 14px; border:0; border-radius:9px; font-weight:bold; cursor:pointer;">Adicionar ao Álbum</button>

          <div id="myAlbumGrid" class="album-grid"></div>
        </div>
      </div>

      <!-- CHAMADA DE VÍDEO DIRETA -->
      <div id="callPanel" class="panel hidden">
        <h3 style="margin-top:0;">Chamada de Vídeo</h3>
        <p id="callStatusText" class="muted">Conectando...</p>
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:10px;">
          <div>
            <div class="muted">Você</div>
            <video id="callLocalVideo" autoplay muted playsinline></video>
          </div>
          <div>
            <div class="muted">Contato</div>
            <video id="callRemoteVideo" autoplay playsinline></video>
          </div>
        </div>
        <button id="btnEndCall" class="red action" type="button">Desligar Chamada</button>
      </div>

      <!-- BARRA INFERIOR FIXA COM OS ÍCONES -->
      <nav class="bottom-nav">
        <button id="navUsers" class="bnav-btn active" type="button">
          <span>👥</span>
          <span>Usuários</span>
        </button>
        <button id="navNews" class="bnav-btn" type="button">
          <span>📰</span>
          <span>Notícias</span>
        </button>
        <button id="navLive" class="bnav-btn" type="button">
          <div class="bnav-center">📹</div>
          <span>Live</span>
        </button>
        <button id="navMessenger" class="bnav-btn" type="button">
          <span>💬</span>
          <span>Messenger</span>
        </button>
        <button id="navMyProfile" class="bnav-btn" type="button">
          <span>🙋</span>
          <span>Meu Perfil</span>
        </button>
      </nav>
    </div>
  </div>

  <script src="https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js"></script>
  <script src="./js/app.js?v=5"></script>
</body>
</html>
