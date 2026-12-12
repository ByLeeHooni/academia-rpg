/* The Tribunal has its own page and scene. This file leaves only campaign access controls here. */
(() => {
  const roomUrl = (campaignId, sessionId) => "./tribunal.html?campaign=" + encodeURIComponent(campaignId) + "&session=" + encodeURIComponent(sessionId);
  const sessionRows = (sessions, campaignId) => sessions.length
    ? sessions.map(s => '<a class="tribunal-session-row tribunal-page-link" href="' + roomUrl(campaignId, s.id) + '" target="_blank" rel="noopener"><b>' + esc(s.title || "Tribunal") + '</b><span>' + esc(TRIBUNAL_PHASE_LABEL[s.phase] || s.phase || "Preparação") + ' · ABRIR EM OUTRA PÁGINA ↗</span></a>').join("")
    : '<p class="tribunal-empty">O Mestre ainda não criou uma sala. Use “Criar Tribunal” na campanha.</p>';

  window.tribunalAdmin = function (campaign, index) {
    const sessions = S.tribunals.filter(t => t.campaignId === campaign.id).slice().sort((a, b) => b.createdAt - a.createdAt);
    return '<section class="card pad tribunal-admin"><div class="row" style="justify-content:space-between;align-items:center"><div><small style="color:var(--mu);letter-spacing:.12em">ACESSO DO TRIBUNAL</small><h2 style="margin:6px 0">Sala 3D em página separada</h2></div><span class="tribunal-state ' + (campaign.tribunalEnabled ? "is-open" : "") + '">' + (campaign.tribunalEnabled ? "LIBERADO AOS JOGADORES" : "SÓ O MESTRE") + '</span></div><p style="color:var(--mu)">O jogo, a sala 3D, o debate e a votação abrem em uma página própria, separada das fichas.</p><button class="btn" data-a="tribunaltoggle" data-i="' + index + '">' + (campaign.tribunalEnabled ? "Ocultar Tribunal dos jogadores" : "Permitir Tribunal para os jogadores") + '</button><div class="tribunal-sessions">' + sessionRows(sessions, campaign.id) + '</div></section>';
  };

  window.tribunalPlayerRoom = function (character) {
    const campaign = S.camps.find(c => c.id === character.camp);
    if (!campaign?.tribunalEnabled) return '<section class="card pad tribunal-room"><h2>Tribunal</h2><p>O Mestre ainda não liberou o Tribunal nesta campanha.</p></section>';
    const sessions = S.tribunals.filter(t => t.campaignId === campaign.id).slice().sort((a, b) => b.createdAt - a.createdAt);
    return '<section class="card pad tribunal-room"><small style="color:var(--mu);letter-spacing:.12em">' + esc(campaign.name || "CAMPANHA") + '</small><h2 style="margin:8px 0">Tribunal</h2><p style="color:var(--mu)">A sala abre separada do sistema de fichas.</p><div class="tribunal-sessions">' + sessionRows(sessions, campaign.id) + '</div></section>';
  };
})();