/*
 * Mapa de ruas do InfraSystem.
 * Usado pela tela /Mapa do web e, copiado, pela tela de mapa do app.
 * Depende do MapLibre GL JS (window.maplibregl).
 * Dados: © colaboradores do OpenStreetMap (ODbL).
 */
(function () {
  'use strict';

  var COR_EMENDA = '#a78bfa';         // roxo claro (não usar vermelho: reservado para cliente caído)
  var COR_NAO_INSTALADA = '#8b93a1';  // cinza: caixa sem SPL
  var COR_RESERVA = '#000000';        // preta: caixa de reserva (sem botão próprio; entra no filtro CTO)
  var CORES = {
    fundo: '#1d2230',
    contorno: '#11141d',
    principal: '#c9a75c',
    secundaria: '#8d98b8',
    rua: '#55607e',
    estrada: '#4a5470',
    destaque: '#4fd1a5',
    texto: '#e6e9f2',
    bairro: '#9fb0d9'
  };

  var ATRIBUICAO = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores do OpenStreetMap</a>';

  function normalizar(texto) {
    return (texto || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim();
  }

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }

  function injetarCss() {
    if (document.getElementById('mapa-ruas-css')) return;
    var css = [
      '.mr-raiz{position:relative;width:100%;height:100%;overflow:hidden;background:' + CORES.fundo + ';font-family:"Segoe UI",Roboto,Arial,sans-serif}',
      '.mr-mapa{position:absolute;inset:0}',
      '.mr-topo{position:absolute;top:10px;left:10px;right:10px;z-index:2;display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:8px;pointer-events:none}',
      '.mr-cidades{display:flex;flex-wrap:wrap;gap:6px;flex:0 1 auto;pointer-events:auto}',
      '.mr-cidade{border:0;border-radius:18px;padding:6px 12px;background:#fff;color:#0b2559;font-weight:600;font-size:14px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);cursor:pointer}',
      '.mr-cidade.ativa{background:' + CORES.destaque + ';color:#0b2033}',
      '.mr-cidade.ceo.ativa{background:#4fb3f6;color:#06213a}',
      '.mr-cidade.emenda.ativa{background:' + COR_EMENDA + ';color:#1d0f45}',
      '.mr-cidade.ni.ativa{background:' + COR_NAO_INSTALADA + ';color:#14181f}',
      '.mr-busca{pointer-events:auto;position:relative;flex:1 1 170px;min-width:150px;max-width:300px}',
      '@media (max-width:520px){.mr-cidade{padding:5px 10px;font-size:13px}.mr-busca{max-width:none}}',
      '.mr-contagem{padding:7px 14px;font-size:12px;color:#6b7488;background:#f6f8fb}',
      '.mr-botoes{display:flex;gap:8px}',
      '.mr-botao.secundario{background:#1f6fd1}',
      '.mr-busca input{width:100%;box-sizing:border-box;border:0;border-radius:10px;padding:7px 12px;font-size:14px;box-shadow:0 2px 6px rgba(0,0,0,.3);outline:none}',
      '.mr-resultados{position:absolute;top:calc(100% + 4px);left:0;right:0;background:#fff;border-radius:12px;max-height:50vh;overflow-y:auto;box-shadow:0 4px 12px rgba(0,0,0,.35);display:none}',
      '.mr-resultados.aberto{display:block}',
      '.mr-resultado{padding:9px 14px;border-bottom:1px solid #eef0f4;cursor:pointer}',
      '.mr-resultado:hover{background:#f3f6fb}',
      '.mr-resultado b{display:block;color:#1f2a44;font-size:14px}',
      '.mr-resultado small{color:#6b7488;font-size:12px}',
      '.mr-cartao{position:absolute;left:10px;right:10px;bottom:28px;z-index:2;max-width:460px;background:#fff;border-radius:14px;padding:14px 16px;box-shadow:0 4px 16px rgba(0,0,0,.4);display:none}',
      '.mr-cartao.aberto{display:block}',
      '.mr-cartao h3{margin:0 28px 6px 0;font-size:18px;color:#1f3a5f}',
      '.mr-cartao p{margin:2px 0;font-size:14px;color:#33394a}',
      '.mr-fechar{position:absolute;top:8px;right:10px;border:0;background:none;font-size:22px;color:#8a90a0;cursor:pointer}',
      '.mr-botao{margin-top:10px;width:100%;border:0;border-radius:10px;padding:10px;background:#7fcf96;color:#fff;font-weight:600;font-size:15px;cursor:pointer}',
      '.mr-aviso{position:absolute;left:50%;transform:translateX(-50%);bottom:28px;z-index:1;background:rgba(0,0,0,.7);color:#fff;font-size:13px;padding:6px 12px;border-radius:14px;display:none;max-width:90%;text-align:center}',
      '.mr-carregando{position:absolute;inset:0;z-index:3;display:none;align-items:center;justify-content:center;background:rgba(29,34,48,.7);color:#fff;font-size:15px}',
      '.mr-carregando.ativo{display:flex}',
      '.mr-compacto .mr-topo{right:52px}',
      '.mr-compacto .mr-busca{max-width:none}',
      '.mr-compacto .mr-cartao{bottom:8px;left:6px;right:6px;padding:10px 12px;max-height:calc(100% - 62px);overflow-y:auto}',
      '.mr-compacto .mr-cartao h3{font-size:16px}',
      '.mr-compacto .mr-cartao p{font-size:13px}',
      '.mr-botao.escolher{background:#0d47a1}',
      '.mr-medir-bt{display:flex!important;align-items:center;justify-content:center}',
      '.mr-medir-bt svg{width:20px;height:20px}',
      '.mr-medir-bt.ativo{background:#ffd84d!important}',
      '.mr-medida{position:absolute;left:10px;right:58px;bottom:28px;z-index:2;max-width:460px;background:#fff;border-radius:14px;padding:12px 14px;box-shadow:0 4px 16px rgba(0,0,0,.4);display:none}',
      '.mr-medida.aberto{display:block}',
      '.mr-medida-total{font-size:22px;font-weight:700;color:#1f3a5f}',
      '.mr-medida-info{font-size:13px;color:#5a6274;margin:2px 0 8px}',
      '.mr-medida .mr-botoes .mr-botao{margin-top:0;padding:8px;font-size:14px}',
      '.mr-botao.cinza{background:#8a93a6}',
      '.mr-botao:disabled{opacity:.45;cursor:default}',
      '.mr-colega{display:flex;flex-direction:column;align-items:center;cursor:pointer}',
      // Reservas de cabo: solicitada = anel laranja tracejado; colocada = bolinha preta cheia.
      '.mr-reserva{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 12px "Segoe UI",Roboto,Arial,sans-serif;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.45)}',
      '.mr-reserva.solicitada{background:rgba(255,152,0,.18);border:3px dashed #ff9800;color:#ffb74d}',
      '.mr-reserva.colocada{background:#111;border:2px solid #fff;color:#fff}',
      '.mr-reserva.selecionada{outline:3px solid #fff;outline-offset:2px}',
      '.mr-colega-ic{width:30px;height:30px;border-radius:50%;background:#ff8f00;border:2px solid #fff;color:#fff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.45)}',
      '.mr-colega-nome{margin-top:2px;background:rgba(0,0,0,.65);color:#fff;font-size:11px;font-weight:600;padding:1px 6px;border-radius:8px;white-space:nowrap}',
      '.mr-colega.antigo{opacity:.6}',
      '.mr-colegas-bt{display:flex!important;align-items:center;justify-content:center;position:relative}',
      '.mr-colegas-bt svg{width:20px;height:20px}',
      '.mr-colegas-bt b{position:absolute;top:-5px;right:-5px;min-width:16px;height:16px;border-radius:8px;background:#ff8f00;color:#fff;font-size:10px;line-height:16px;text-align:center;padding:0 3px;box-sizing:border-box}',
      '.mr-cartao .mr-resultado{padding:8px 4px}',
      '.mr-vazio{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;color:#cfd6e6;padding:30px;font-size:15px}'
    ].join('\n');
    var s = document.createElement('style');
    s.id = 'mapa-ruas-css';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function estilo() {
    // Largura das ruas conforme o zoom e o tipo; extra engrossa a borda e o destaque.
    function larguraRua(extra) {
      function porTipo(principal, secundaria, estrada, outra) {
        return ['+', extra, ['match', ['get', 'tipo'],
          ['trunk', 'primary', 'motorway'], principal,
          ['secondary', 'tertiary'], secundaria,
          ['track', 'service'], estrada,
          outra]];
      }
      return ['interpolate', ['exponential', 1.6], ['zoom'],
        11, porTipo(2, 1.2, 0.5, 0.5),
        15, porTipo(7, 5.5, 2, 4),
        18, porTipo(26, 22, 8, 18)];
    }

    var ehRua = ['==', ['get', 't'], 'r'];

    return {
      version: 8,
      glyphs: 'glifos://{fontstack}/{range}',
      sources: {
        dados: {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
          attribution: ATRIBUICAO
        }
      },
      layers: [
        { id: 'fundo', type: 'background', paint: { 'background-color': CORES.fundo } },
        {
          id: 'bairros-contorno', type: 'line', source: 'dados',
          filter: ['==', ['get', 't'], 'bc'],
          paint: { 'line-color': '#5b6b9a', 'line-width': 1, 'line-dasharray': [3, 3], 'line-opacity': 0.55 }
        },
        {
          id: 'ruas-borda', type: 'line', source: 'dados', filter: ehRua,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': CORES.contorno, 'line-width': larguraRua(1.5) }
        },
        {
          id: 'ruas', type: 'line', source: 'dados', filter: ehRua,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': ['match', ['get', 'tipo'],
              ['trunk', 'primary', 'motorway', 'trunk_link', 'primary_link', 'motorway_link'], CORES.principal,
              ['secondary', 'tertiary', 'secondary_link', 'tertiary_link'], CORES.secundaria,
              ['track', 'service'], CORES.estrada,
              CORES.rua],
            'line-width': larguraRua(0)
          }
        },
        {
          id: 'ruas-destaque', type: 'line', source: 'dados',
          filter: ['==', ['get', 'id'], -1],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': CORES.destaque, 'line-width': larguraRua(2) }
        },
        {
          id: 'ruas-nomes', type: 'symbol', source: 'dados', minzoom: 14,
          filter: ['all', ehRua, ['!=', ['get', 'nome'], '']],
          layout: {
            'symbol-placement': 'line',
            'text-field': ['get', 'nome'],
            'text-font': ['Noto Sans Regular'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10, 17, 13, 19, 16],
            'text-max-angle': 35,
            'symbol-spacing': 300
          },
          paint: { 'text-color': CORES.texto, 'text-halo-color': CORES.fundo, 'text-halo-width': 1.6 }
        },
        {
          id: 'bairros-nomes', type: 'symbol', source: 'dados', minzoom: 12, maxzoom: 17,
          filter: ['==', ['get', 't'], 'b'],
          layout: {
            'text-field': ['upcase', ['get', 'nome']],
            'text-font': ['Noto Sans Regular'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 16, 14],
            'text-letter-spacing': 0.12,
            'text-max-width': 8
          },
          paint: { 'text-color': CORES.bairro, 'text-halo-color': CORES.fundo, 'text-halo-width': 2, 'text-opacity': 0.9 }
        }
      ]
    };
  }

  var protocoloRegistrado = false;

  function registrarFontes(carregarFonte) {
    if (protocoloRegistrado) return;
    protocoloRegistrado = true;
    window.maplibregl.addProtocol('glifos', function (params) {
      var faixa = (params.url.match(/(\d+-\d+)(\.pbf)?$/) || [])[1];
      return Promise.resolve(faixa ? carregarFonte(faixa) : null)
        .catch(function () { return null; })
        .then(function (dados) { return { data: dados || new ArrayBuffer(0) }; });
    });
  }

  function criar(opcoes) {
    var maplibregl = window.maplibregl;
    injetarCss();
    registrarFontes(opcoes.carregarFonte);

    var raiz = opcoes.elemento;
    raiz.classList.add('mr-raiz');
    // Compacto: mapa pequeno (ex.: Nova O.S. do app); o cartão rola dentro do mapa.
    if (opcoes.compacto) raiz.classList.add('mr-compacto');
    raiz.innerHTML = '';

    var divMapa = el('div', 'mr-mapa');
    // Estilo direto no elemento: o CSS do MapLibre (.maplibregl-map { position: relative })
    // pode carregar depois e deixar o mapa com altura zero.
    divMapa.style.cssText = 'position:absolute;top:0;left:0;right:0;bottom:0;width:100%;height:100%;';
    var topo = el('div', 'mr-topo');
    var barraCidades = el('div', 'mr-cidades');
    var busca = el('div', 'mr-busca');
    var campo = el('input');
    campo.type = 'search';
    campo.placeholder = 'Pesquisar rua, bairro ou caixa';
    campo.setAttribute('autocomplete', 'off');
    var listaResultados = el('div', 'mr-resultados');

    busca.appendChild(campo);
    busca.appendChild(listaResultados);
    // semFiltros: só a pesquisa no topo (ex.: mapinha da Nova O.S. do app).
    if (opcoes.semFiltros) barraCidades.style.display = 'none';
    // semTopo: sem filtros e sem pesquisa (ex.: mapinha do detalhe da O.S.).
    if (opcoes.semTopo) topo.style.display = 'none';
    topo.appendChild(barraCidades);
    topo.appendChild(busca);

    var cartao = el('div', 'mr-cartao');
    var aviso = el('div', 'mr-aviso');
    var carregando = el('div', 'mr-carregando', 'Carregando mapa...');

    raiz.appendChild(divMapa);
    raiz.appendChild(topo);
    raiz.appendChild(cartao);
    raiz.appendChild(aviso);
    raiz.appendChild(carregando);
    var painelMedida = el('div', 'mr-medida');
    raiz.appendChild(painelMedida);

    var cidades = opcoes.cidades || [];
    // Todas as cidades aparecem juntas (sem filtro de cidade).
    var dadosPorCidade = {};   // id da cidade -> features (com cidade/cidadeId nas propriedades)
    var dadosAtuais = null;
    // Ponto para destacar ao abrir (ex.: localização salva numa O.S.).
    var ponto = opcoes.ponto && isFinite(opcoes.ponto.lat) && isFinite(opcoes.ponto.lon) ? opcoes.ponto : null;
    // enquadrar: false não move o mapa quando as ruas chegam (ex.: abre na posição do GPS).
    var enquadrado = !!ponto || opcoes.enquadrar === false;
    function cidadePorId(id) { return cidades.filter(function (c) { return c.id === id; })[0]; }
    function nomeCidade(p) {
      var c = cidadePorId(p && p.cidadeId);
      return c ? c.nome + (c.uf ? ' - ' + c.uf : '') : (p && p.cidade) || '';
    }
    var indiceBusca = [];

    // Região padrão (Taquara, Parobé e Igrejinha) quando ainda não há cidades.
    var REGIAO = [-50.95, -29.75, -50.65, -29.55];

    if (cidades.length === 0 && !opcoes.carregarCaixas) {
      var vazio = el('div', 'mr-vazio', opcoes.textoSemCidades ||
        'Nenhuma cidade foi importada ainda. O administrador importa as ruas em Mapa > Importar.');
      raiz.appendChild(vazio);
      topo.style.display = 'none';
      return { recarregar: function () {}, mostrarAviso: mostrarAviso };
    }

    var mapa = new maplibregl.Map({
      container: divMapa,
      style: estilo(),
      bounds: ponto ? undefined : (cidades.length ? cidades[0].bbox : REGIAO),
      center: ponto ? [ponto.lon, ponto.lat] : undefined,
      zoom: ponto ? 17 : undefined,
      fitBoundsOptions: { padding: 20 },
      maxZoom: 19.5,
      minZoom: 9,
      // Sem o botão ⓘ no mapa: o crédito do OpenStreetMap (ODbL) fica no texto
      // embaixo do mapa no web e em Meu perfil no app.
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false
    });
    mapa.touchZoomRotate.disableRotation();

    // Espera o evento 'load' (só acontece uma vez). Não usar isStyleLoaded():
    // ele fica false enquanto outra camada ainda carrega, e aí o 'load'
    // nunca mais dispara, deixando as ruas ou as caixas sem aparecer.
    var mapaPronto = false;
    var filaPronto = [];
    function quandoPronto(fn) {
      if (mapaPronto) fn(); else filaPronto.push(fn);
    }
    mapa.on('load', function () {
      mapaPronto = true;
      var fila = filaPronto;
      filaPronto = [];
      fila.forEach(function (fn) {
        try { fn(); } catch (e) { console.error('Mapa:', e); }
      });
    });
    mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    mapa.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    if (opcoes.localizacao && navigator.geolocation) {
      // Localizador: mostra no mapa onde a pessoa (técnico) está agora.
      var localizador = new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true, timeout: 15000 },
        trackUserLocation: true,
        showAccuracyCircle: true,
        fitBoundsOptions: { maxZoom: 17 }
      });
      mapa.addControl(localizador, 'bottom-right');
      localizador.on('error', function () {
        mostrarAviso('Não foi possível pegar sua localização. Confira se o GPS está ligado e se o app/navegador tem permissão.', 7);
      });
    }

    // ===== Ponto destacado (localização de uma O.S.) =====
    function cartaoPonto() {
      var lat = Number(ponto.lat).toFixed(6), lon = Number(ponto.lon).toFixed(6);
      var linhas = (ponto.linhas || []).slice();
      linhas.push('Coordenadas: ' + lat + ', ' + lon);
      abrirCartao({
        titulo: ponto.titulo || 'Localização',
        linhas: linhas,
        botoes: [{
          texto: 'Como chegar',
          acao: function () { abrirLink('https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lon); }
        }]
      });
    }

    var marcador = null;
    // Coloca, move ou tira (null) o alfinete vermelho. voar: centraliza o mapa nele.
    function definirPonto(novo, voar) {
      ponto = novo && isFinite(novo.lat) && isFinite(novo.lon) ? novo : null;
      if (!ponto) {
        if (marcador) { marcador.remove(); marcador = null; }
        return;
      }
      if (!marcador) {
        marcador = new maplibregl.Marker({ color: '#e53935' });
        marcador.getElement().style.cursor = 'pointer';
        marcador.getElement().addEventListener('click', function (e) {
          e.stopPropagation();
          if (!ponto) return;
          mapa.easeTo({ center: [ponto.lon, ponto.lat] });
          cartaoPonto();
        });
      }
      marcador.setLngLat([ponto.lon, ponto.lat]).addTo(mapa);
      if (voar) mapa.easeTo({ center: [ponto.lon, ponto.lat], zoom: Math.max(mapa.getZoom(), 17) });
    }

    if (ponto) {
      definirPonto(ponto);
      // abrirCartaoPonto: false deixa o mapinha livre (o cartão abre ao tocar no alfinete).
      if (opcoes.abrirCartaoPonto !== false) quandoPronto(cartaoPonto);
    }

    // Botão "usar este ponto" (ex.: localização da Nova O.S. no web).
    function botaoUsarPonto(lngLat) {
      return {
        texto: opcoes.textoEscolherPonto || 'Usar este ponto',
        classe: 'escolher',
        acao: function () {
          opcoes.aoEscolherPonto(lngLat.lat, lngLat.lng);
          fecharCartao();
        }
      };
    }

    // ===== Caixas de fibra (CTO, CEO, emendas, FTTB, torres) =====
    // Vermelho fica reservado para caixa com cliente caído (mapa interativo, no futuro).
    var CORES_CAIXA = ['case',
      ['==', ['get', 'naoInstalada'], true], COR_NAO_INSTALADA,
      ['match', ['get', 'tipo'], 'FTTB', '#b57edc', 'Torre', '#f2a33a', 'CEO', '#4fb3f6', 'Emenda', COR_EMENDA, 'Reserva', COR_RESERVA, '#3ecf8e']];
    var caixasVisiveis = true; // há pelo menos um tipo ligado
    var indiceCaixas = [];
    var todasCaixas = [];
    // Botões de filtro: CEO azul, emenda roxa, caixa sem SPL (não instalada) cinza; o resto entra em CTO.
    var FILTROS = [
      { tipo: 'CTO', rotulo: 'CTO', classe: '', grupo: '#2f9e6e', borda: 'rgba(127,224,176,0.45)' },
      { tipo: 'CEO', rotulo: 'CEO', classe: ' ceo', grupo: '#2f7fbf', borda: 'rgba(79,179,246,0.45)' },
      { tipo: 'Emenda', rotulo: 'Emenda', classe: ' emenda', grupo: '#6d55c9', borda: 'rgba(167,139,250,0.45)' },
      { tipo: 'NI', rotulo: 'Não instalada', classe: ' ni', grupo: '#5d6573', borda: 'rgba(139,147,161,0.45)' }
    ];
    var tiposLigados = { CTO: true, CEO: true, Emenda: true, NI: true };
    function classeCaixa(p) {
      if (!p) return 'CTO';
      if (p.tipo === 'CEO') return 'CEO';
      if (p.tipo === 'Emenda') return 'Emenda';
      if (p.naoInstalada) return 'NI';
      return 'CTO';
    }

    function aplicarFiltroCaixas() {
      var ligados = FILTROS.filter(function (f) { return tiposLigados[f.tipo]; });
      caixasVisiveis = ligados.length > 0;
      var visiveis = todasCaixas.filter(function (f) { return tiposLigados[classeCaixa(f.properties)]; });
      quandoPronto(function () {
        if (!mapa.getSource('caixas')) adicionarCamadasCaixas();
        mapa.getSource('caixas').setData({ type: 'FeatureCollection', features: visiveis });
        // Com um só filtro ligado, os grupos ficam da cor dos pontos dele.
        var cor = ligados.length === 1 ? ligados[0] : FILTROS[0];
        mapa.setPaintProperty('caixas-grupo', 'circle-color', cor.grupo);
        mapa.setPaintProperty('caixas-grupo', 'circle-stroke-color', cor.borda);
      });
    }

    function adicionarCamadasCaixas() {
      mapa.addSource('caixas', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        cluster: true,
        clusterMaxZoom: 15,
        clusterRadius: 45
      });
      // As camadas das caixas ficam por baixo da régua, se ela já existir.
      var antes = mapa.getLayer('medida-linha') ? 'medida-linha' : undefined;
      var addLayer = function (camada) { mapa.addLayer(camada, antes); };
      addLayer({
        id: 'caixas-grupo', type: 'circle', source: 'caixas', filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#2f9e6e',
          'circle-radius': ['step', ['get', 'point_count'], 15, 10, 19, 50, 24],
          'circle-stroke-color': 'rgba(127,224,176,0.45)',
          'circle-stroke-width': 5
        }
      });
      addLayer({
        id: 'caixas-grupo-num', type: 'symbol', source: 'caixas', filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-allow-overlap': true },
        paint: { 'text-color': '#ffffff' }
      });
      addLayer({
        id: 'caixas', type: 'circle', source: 'caixas', filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': CORES_CAIXA,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 4, 16, 7, 19, 11],
          // Reserva é preta: contorno claro para aparecer no fundo escuro.
          'circle-stroke-color': ['match', ['get', 'tipo'], 'Reserva', '#e6e9f0', '#0f121b'],
          'circle-stroke-width': 2
        }
      });
      addLayer({
        id: 'caixas-destaque', type: 'circle', source: 'caixas',
        filter: ['==', ['get', 'id'], -1],
        paint: {
          'circle-color': 'rgba(255,216,77,0.25)',
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 12, 16, 16, 19, 22],
          'circle-stroke-color': '#ffd84d',
          'circle-stroke-width': 3
        }
      });
      addLayer({
        id: 'caixas-nomes', type: 'symbol', source: 'caixas', minzoom: 16, filter: ['!', ['has', 'point_count']],
        layout: {
          'text-field': ['get', 'nome'], 'text-font': ['Noto Sans Regular'], 'text-size': 11,
          'text-anchor': 'top', 'text-offset': [0, 1.5]
        },
        paint: { 'text-color': '#d9f7e8', 'text-halo-color': CORES.fundo, 'text-halo-width': 1.5 }
      });
    }

    function carregarCaixas() {
      if (!opcoes.carregarCaixas) return;
      Promise.resolve(opcoes.carregarCaixas())
        .then(function (geojson) {
          if (!geojson || !geojson.features) return;
          todasCaixas = geojson.features;
          aplicarFiltroCaixas();
          indiceCaixas = geojson.features.map(function (f) {
            var p = f.properties || {};
            return {
              tipo: 'c', nome: p.nome, props: p, coord: f.geometry.coordinates,
              textoBusca: normalizar([p.nome, p.rede, p.tipo, p.descricao, p.poste ? 'poste ' + p.poste : ''].join(' '))
            };
          });
          desenharCidades();
          if (caixaPendente) irParaCaixa(caixaPendente.nome, caixaPendente.abrir);
          if (redePendente) enquadrarRede(redePendente);
        })
        .catch(function (erro) {
          mostrarAviso('Não foi possível carregar as caixas: ' + (erro && erro.message ? erro.message : erro), 6);
        });
    }

    function alternarTipo(tipo) {
      tiposLigados[tipo] = !tiposLigados[tipo];
      fecharCartao();
      aplicarFiltroCaixas();
      desenharCidades();
      if (campo.value) pesquisar();
    }

    function destacarCaixa(id) {
      if (mapa.getLayer('caixas-destaque')) {
        mapa.setFilter('caixas-destaque', ['==', ['get', 'id'], id == null ? -1 : id]);
      }
    }

    function abrirLink(url) {
      if (opcoes.abrirLink) opcoes.abrirLink(url);
      else window.open(url, '_blank', 'noopener');
    }

    // Evita "CAIXA - CAIXA PL 1-12": nomes do MK já começam com CAIXA/CEO/CTO.
    function tituloCaixa(p, separador) {
      if (/^\s*(caixa|ceo|cto|torre|reserva|reseva)\b/i.test(p.nome)) return p.nome;
      return (p.tipo === 'Torre' ? 'Torre' : 'Caixa') + separador + p.nome;
    }

    function cartaoCaixa(p, coord) {
      var linhas = ['Tipo: ' + (p.tipo === 'Reserva' ? 'Reserva de cabo' : p.tipo)];
      if (p.naoInstalada) linhas.push('Situação: Caixa não instalada (sem SPL)');
      else if (p.spl) linhas.push('SPL: ' + p.spl);
      if (p.portasTotal != null) {
        linhas.push('Portas: ' + (p.portasLivres != null ? p.portasLivres + ' disponíveis de ' : '') + p.portasTotal);
      }
      if (p.cabos) {
        // Cabo(s) que chegam na caixa, do CSV de cabos do MK: "2 FO · 3-2FO 1PL 1-4/R-1PL4/2/8 · 254 m".
        String(p.cabos).split('\n').forEach(function (c) { if (c) linhas.push('Cabo: ' + c); });
      }
      if (p.descricao) linhas.push('Descrição: ' + p.descricao);
      if (p.rede) linhas.push('Rede: ' + p.rede);
      if (p.olt) linhas.push('OLT: ' + p.olt);
      var endereco = [p.rua, p.bairro, p.cidade].filter(Boolean).join(', ');
      if (endereco) linhas.push((p.rua ? 'Endereço: ' : 'Cidade: ') + endereco);
      // Fabricante, poste e coordenadas continuam nos dados, mas não aparecem no cartão (pedido do Marcos).
      var botoes = [];
      if (coord) {
        var lat = coord[1].toFixed(6), lon = coord[0].toFixed(6);
        botoes.push({
          texto: 'Como chegar',
          acao: function () { abrirLink('https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lon); }
        });
      }
      if (opcoes.aoEscolherCaixa) {
        // Ex.: Nova O.S. do app: o técnico escolhe a caixa direto no mapa.
        botoes.unshift({
          texto: opcoes.textoEscolherCaixa || 'Usar esta caixa',
          classe: 'escolher',
          acao: function () { opcoes.aoEscolherCaixa(p, coord); fecharCartao(); }
        });
      }
      abrirCartao({ titulo: tituloCaixa(p, ' - '), linhas: linhas, botoes: botoes });
      destacarCaixa(p.id);
    }

    function mostrarAviso(texto, segundos) {
      aviso.textContent = texto;
      aviso.style.display = texto ? 'block' : 'none';
      if (texto && segundos) {
        setTimeout(function () { if (aviso.textContent === texto) aviso.style.display = 'none'; }, segundos * 1000);
      }
    }

    // Barra de filtros: CTO, CEO, Emenda e Não instalada (liga e desliga cada um).
    function desenharCidades() {
      barraCidades.innerHTML = '';
      var tem = {};
      todasCaixas.forEach(function (f) { tem[classeCaixa(f.properties)] = true; });
      FILTROS.forEach(function (filtro) {
        var tipo = filtro.tipo;
        if (!tem[tipo]) return;
        var ligado = tiposLigados[tipo];
        var b = el('button', 'mr-cidade' + filtro.classe + (ligado ? ' ativa' : ''), (ligado ? '● ' : '○ ') + filtro.rotulo);
        b.type = 'button';
        b.title = (ligado ? 'Esconder ' : 'Mostrar ') + filtro.rotulo;
        b.onclick = function () { alternarTipo(tipo); };
        barraCidades.appendChild(b);
      });
    }

    function montarIndice(geojson) {
      var porNome = {};
      geojson.features.forEach(function (f) {
        var p = f.properties || {};
        if (p.t !== 'r' && p.t !== 'b') return;
        if (!p.nome) return;
        var chave = p.t + ':' + p.cidadeId + ':' + p.nome;
        var item = porNome[chave];
        if (!item) {
          item = porNome[chave] = {
            tipo: p.t, nome: p.nome, busca: normalizar(p.nome), cidadeId: p.cidadeId,
            bairros: {}, bbox: [180, 90, -180, -90]
          };
        }
        if (p.bairro) item.bairros[p.bairro] = true;
        var coords = f.geometry.type === 'Point' ? [f.geometry.coordinates] : f.geometry.coordinates;
        coords.forEach(function (c) {
          if (c[0] < item.bbox[0]) item.bbox[0] = c[0];
          if (c[1] < item.bbox[1]) item.bbox[1] = c[1];
          if (c[0] > item.bbox[2]) item.bbox[2] = c[0];
          if (c[1] > item.bbox[3]) item.bbox[3] = c[1];
        });
      });
      indiceBusca = Object.keys(porNome).map(function (k) {
        var it = porNome[k];
        it.listaBairros = Object.keys(it.bairros).sort();
        it.textoBusca = it.busca + ' ' + normalizar(it.listaBairros.join(' '));
        return it;
      });
      indiceBusca.sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    }

    // Junta as ruas de todas as cidades numa camada só.
    function juntarCidades() {
      var features = [];
      cidades.forEach(function (c) { if (dadosPorCidade[c.id]) features = features.concat(dadosPorCidade[c.id]); });
      dadosAtuais = { type: 'FeatureCollection', features: features };
      quandoPronto(function () {
        mapa.getSource('dados').setData(dadosAtuais);
        if (!enquadrado) {
          enquadrado = true;
          mapa.fitBounds(limitesDeTodas(), { padding: 20, animate: false });
        }
      });
      montarIndice(dadosAtuais);
    }

    function limitesDeTodas() {
      var b = [180, 90, -180, -90];
      cidades.forEach(function (c) {
        b[0] = Math.min(b[0], c.bbox[0]); b[1] = Math.min(b[1], c.bbox[1]);
        b[2] = Math.max(b[2], c.bbox[2]); b[3] = Math.max(b[3], c.bbox[3]);
      });
      return b;
    }

    function carregarUmaCidade(cidade) {
      return Promise.resolve(opcoes.carregarCidade(cidade)).then(function (geojson) {
        var fs = (geojson && geojson.features) || [];
        fs.forEach(function (f) {
          f.properties = f.properties || {};
          f.properties.cidadeId = cidade.id;
          f.properties.cidade = cidade.nome;
        });
        dadosPorCidade[cidade.id] = fs;
      }).catch(function (erro) {
        mostrarAviso('Não foi possível carregar ' + cidade.nome + ': ' + (erro && erro.message ? erro.message : erro), 8);
      });
    }

    function carregarCidades(lista) {
      carregando.classList.add('ativo');
      return Promise.all(lista.map(carregarUmaCidade))
        .then(juntarCidades)
        .then(function () { carregando.classList.remove('ativo'); });
    }

    function destacar(filtro) {
      if (!mapa.getLayer('ruas-destaque')) return;
      mapa.setFilter('ruas-destaque', filtro || ['==', ['get', 'id'], -1]);
    }

    function fecharCartao() {
      cartao.classList.remove('aberto');
      destacar(null);
      destacarCaixa(null);
    }

    function abrirCartao(info) {
      cartao.innerHTML = '';
      var fechar = el('button', 'mr-fechar', '×');
      fechar.type = 'button';
      fechar.setAttribute('aria-label', 'Fechar');
      fechar.onclick = fecharCartao;
      cartao.appendChild(fechar);
      cartao.appendChild(el('h3', null, info.titulo));
      info.linhas.forEach(function (l) { cartao.appendChild(el('p', null, l)); });
      destacarCaixa(null);

      if (info.botoes && info.botoes.length) {
        var linhaBotoes = el('div', 'mr-botoes');
        info.botoes.forEach(function (b) {
          var bt = el('button', 'mr-botao ' + (b.classe || 'secundario'), b.texto);
          bt.type = 'button';
          bt.onclick = b.acao;
          linhaBotoes.appendChild(bt);
        });
        cartao.appendChild(linhaBotoes);
      }

      if (info.rua && opcoes.podeEditar && opcoes.aoEditarBairro) {
        var botao = el('button', 'mr-botao', 'Corrigir bairro');
        botao.type = 'button';
        botao.onclick = function () {
          var cidadeDaRua = cidadePorId(info.rua.cidadeId);
          Promise.resolve(opcoes.aoEditarBairro(info.rua, cidadeDaRua)).then(function (mudou) {
            if (mudou && cidadeDaRua) {
              mostrarAviso('Bairro atualizado.', 3);
              carregarCidades([cidadeDaRua]);
            }
          });
        };
        cartao.appendChild(botao);
      }
      cartao.classList.add('aberto');
    }

    // Toque numa rua: mostra nome, bairro e cidade.
    mapa.on('click', function (e) {
      if (medindo) { adicionarPontoMedida(e.point, e.lngLat); return; }
      // Mapinha das reservas de cabo: tocar no mapa marca uma reserva ali.
      if (opcoes.aoMarcarReserva) { fecharCartao(); opcoes.aoMarcarReserva(e.lngLat.lat, e.lngLat.lng); return; }
      var p = e.point;
      var caixa = caixasVisiveis && mapa.getLayer('caixas')
        ? mapa.queryRenderedFeatures([[p.x - 10, p.y - 10], [p.x + 10, p.y + 10]], { layers: ['caixas', 'caixas-grupo'] })
        : [];
      if (caixa.length) {
        var f = caixa[0];
        if (f.properties.point_count) {
          Promise.resolve(mapa.getSource('caixas').getClusterExpansionZoom(f.properties.cluster_id))
            .then(function (zoom) { mapa.easeTo({ center: f.geometry.coordinates, zoom: Math.min(zoom + 0.5, 19) }); });
          return;
        }
        destacar(null);
        cartaoCaixa(f.properties, f.geometry.coordinates);
        return;
      }
      var achados = mapa.queryRenderedFeatures([[p.x - 8, p.y - 8], [p.x + 8, p.y + 8]], { layers: ['ruas'] });
      if (!achados.length) {
        if (!opcoes.aoEscolherPonto) { fecharCartao(); return; }
        destacar(null);
        abrirCartao({
          titulo: 'Ponto no mapa',
          linhas: ['Coordenadas: ' + e.lngLat.lat.toFixed(6) + ', ' + e.lngLat.lng.toFixed(6)],
          botoes: [botaoUsarPonto(e.lngLat)]
        });
        return;
      }
      var rua = achados[0].properties;
      destacar(rua.nome
        ? ['all', ['==', ['get', 't'], 'r'], ['==', ['get', 'nome'], rua.nome], ['==', ['get', 'cidadeId'], rua.cidadeId]]
        : ['==', ['get', 'id'], rua.id]);
      abrirCartao({
        titulo: rua.nome || 'Rua sem nome',
        linhas: [
          'Bairro: ' + (rua.bairro || 'não identificado'),
          'Cidade: ' + nomeCidade(rua)
        ],
        botoes: opcoes.aoEscolherPonto ? [botaoUsarPonto(e.lngLat)] : null,
        rua: rua
      });
    });

    mapa.on('mouseenter', 'ruas', function () { if (!medindo) mapa.getCanvas().style.cursor = 'pointer'; });
    mapa.on('mousemove', function (e) {
      if (medindo || !mapa.getLayer('caixas')) return;
      var sobre = mapa.queryRenderedFeatures(e.point, { layers: ['caixas', 'caixas-grupo'] }).length > 0;
      if (sobre) mapa.getCanvas().style.cursor = 'pointer';
    });
    mapa.on('mouseleave', 'ruas', function () { if (!medindo) mapa.getCanvas().style.cursor = ''; });

    // ===== Medir distância (régua) =====
    // Liga no botão de régua; cada toque no mapa marca um ponto. Tocar perto de
    // uma caixa usa o local exato da caixa. Mostra o total e cada trecho em metros.
    var medindo = false;
    var pontosMedida = []; // { coord: [lon, lat], nome }

    function distanciaMetros(a, b) {
      var R = 6371008.8, rad = Math.PI / 180;
      var dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad;
      var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
      return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
    }

    function formatarDistancia(m) {
      if (m < 1000) return (m < 10 ? m.toFixed(1).replace('.', ',') : String(Math.round(m))) + ' m';
      return (m / 1000).toFixed(m < 10000 ? 2 : 1).replace('.', ',') + ' km';
    }

    function totalMedida() {
      var t = 0;
      for (var i = 1; i < pontosMedida.length; i++) t += distanciaMetros(pontosMedida[i - 1].coord, pontosMedida[i].coord);
      return t;
    }

    function garantirCamadasMedida() {
      if (mapa.getSource('medida')) return;
      mapa.addSource('medida', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      mapa.addLayer({
        id: 'medida-linha', type: 'line', source: 'medida', filter: ['==', ['get', 'm'], 'linha'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffd84d', 'line-width': 3, 'line-dasharray': [2, 1.5] }
      });
      mapa.addLayer({
        id: 'medida-pontos', type: 'circle', source: 'medida', filter: ['==', ['get', 'm'], 'ponto'],
        paint: {
          'circle-color': ['case', ['get', 'caixa'], '#ffd84d', '#ffffff'],
          'circle-radius': 6,
          'circle-stroke-color': '#1d2230',
          'circle-stroke-width': 2
        }
      });
      mapa.addLayer({
        id: 'medida-trechos', type: 'symbol', source: 'medida', filter: ['==', ['get', 'm'], 'trecho'],
        layout: {
          'text-field': ['get', 'texto'], 'text-font': ['Noto Sans Regular'], 'text-size': 13,
          'text-allow-overlap': true, 'text-ignore-placement': true
        },
        paint: { 'text-color': '#1d2230', 'text-halo-color': '#ffd84d', 'text-halo-width': 3 }
      });
    }

    function desenharMedida() {
      var features = [];
      var coords = pontosMedida.map(function (p) { return p.coord; });
      if (coords.length > 1) {
        features.push({ type: 'Feature', properties: { m: 'linha' }, geometry: { type: 'LineString', coordinates: coords } });
        for (var i = 1; i < coords.length; i++) {
          features.push({
            type: 'Feature',
            properties: { m: 'trecho', texto: formatarDistancia(distanciaMetros(coords[i - 1], coords[i])) },
            geometry: { type: 'Point', coordinates: [(coords[i - 1][0] + coords[i][0]) / 2, (coords[i - 1][1] + coords[i][1]) / 2] }
          });
        }
      }
      pontosMedida.forEach(function (p) {
        features.push({ type: 'Feature', properties: { m: 'ponto', caixa: !!p.nome }, geometry: { type: 'Point', coordinates: p.coord } });
      });
      quandoPronto(function () {
        garantirCamadasMedida();
        mapa.getSource('medida').setData({ type: 'FeatureCollection', features: features });
      });
      desenharPainelMedida();
    }

    function desenharPainelMedida() {
      painelMedida.innerHTML = '';
      if (!medindo) { painelMedida.classList.remove('aberto'); return; }
      var n = pontosMedida.length;
      painelMedida.appendChild(el('div', 'mr-medida-total', n > 1 ? formatarDistancia(totalMedida()) : 'Medir distância'));
      var info;
      if (n === 0) info = 'Toque no mapa ou numa caixa para marcar o início.';
      else if (n === 1) info = 'Início: ' + (pontosMedida[0].nome || 'ponto no mapa') + '. Toque no próximo ponto.';
      else {
        info = n + ' pontos · ' + (n - 1) + (n === 2 ? ' trecho' : ' trechos') + ' em linha reta';
        var primeiro = pontosMedida[0].nome, ultimo = pontosMedida[n - 1].nome;
        if (primeiro || ultimo) info += ' · ' + (primeiro || 'ponto') + ' → ' + (ultimo || 'ponto');
      }
      painelMedida.appendChild(el('div', 'mr-medida-info', info));
      var linha = el('div', 'mr-botoes');
      [
        { texto: 'Desfazer', classe: ' secundario', desligado: n === 0, acao: function () { pontosMedida.pop(); desenharMedida(); } },
        { texto: 'Limpar', classe: ' secundario', desligado: n === 0, acao: function () { pontosMedida = []; desenharMedida(); } },
        { texto: 'Sair', classe: ' cinza', acao: function () { alternarMedida(false); } }
      ].forEach(function (b) {
        var bt = el('button', 'mr-botao' + b.classe, b.texto);
        bt.type = 'button';
        bt.disabled = !!b.desligado;
        bt.onclick = b.acao;
        linha.appendChild(bt);
      });
      painelMedida.appendChild(linha);
      painelMedida.classList.add('aberto');
    }

    function adicionarPontoMedida(ponto, lngLat) {
      var coord = [lngLat.lng, lngLat.lat], nome = null;
      if (caixasVisiveis && mapa.getLayer('caixas')) {
        var perto = mapa.queryRenderedFeatures([[ponto.x - 14, ponto.y - 14], [ponto.x + 14, ponto.y + 14]], { layers: ['caixas'] });
        if (perto.length) {
          coord = perto[0].geometry.coordinates.slice();
          nome = perto[0].properties.nome || 'caixa';
        }
      }
      pontosMedida.push({ coord: coord, nome: nome });
      desenharMedida();
    }

    var botaoMedir = null;
    function alternarMedida(ligar) {
      medindo = ligar == null ? !medindo : ligar;
      if (botaoMedir) {
        botaoMedir.classList.toggle('ativo', medindo);
        botaoMedir.title = medindo ? 'Parar de medir' : 'Medir distância';
      }
      pontosMedida = [];
      if (medindo) fecharCartao();
      mapa.getCanvas().style.cursor = medindo ? 'crosshair' : '';
      desenharMedida();
    }

    // semMedir: sem a régua (ex.: mapinha das reservas, que tem o localizador no lugar).
    if (!opcoes.semMedir) mapa.addControl({
      onAdd: function () {
        var grupo = el('div', 'maplibregl-ctrl maplibregl-ctrl-group');
        botaoMedir = el('button', 'mr-medir-bt');
        botaoMedir.type = 'button';
        botaoMedir.title = 'Medir distância';
        botaoMedir.setAttribute('aria-label', 'Medir distância');
        botaoMedir.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M3 16.5 16.5 3 21 7.5 7.5 21z"/><path d="M7 12.5l1.8 1.8M9.8 9.7l1.3 1.3M12.5 7l1.8 1.8M15.3 4.2l1.3 1.3"/></svg>';
        botaoMedir.onclick = function () { alternarMedida(); };
        grupo.appendChild(botaoMedir);
        return grupo;
      },
      onRemove: function () {}
    }, 'bottom-right');

    // Pesquisa por rua ou bairro (sem acento, várias palavras).
    function pesquisar() {
      var termos = normalizar(campo.value).split(/\s+/).filter(Boolean);
      listaResultados.innerHTML = '';
      if (!termos.length) { listaResultados.classList.remove('aberto'); return; }

      var confere = function (it) {
        return termos.every(function (t) { return it.textoBusca.indexOf(t) >= 0; });
      };
      // Pesquisa livre: caixas, ruas e bairros juntos.
      // Primeiro o que começa com o texto digitado (ex.: "IN1-1" acha a caixa IN1-1 no topo).
      var inicio = normalizar(campo.value).replace(/\s+/g, '');
      var comeca = function (it) { return normalizar(it.nome).replace(/\s+/g, '').indexOf(inicio) === 0 ? 0 : 1; };
      var caixasAchadas = indiceCaixas.filter(function (it) { return tiposLigados[classeCaixa(it.props)] && confere(it); });
      caixasAchadas.sort(function (a, b) {
        return comeca(a) - comeca(b) || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true });
      });
      var ruasAchadas = indiceBusca.filter(confere);
      var achados = caixasAchadas.slice(0, 25).concat(ruasAchadas.slice(0, 30));
      achados.sort(function (a, b) { return comeca(a) - comeca(b); }); // estável: mantém a ordem do grupo

      if (!achados.length) {
        listaResultados.appendChild(el('div', 'mr-resultado', 'Nada encontrado'));
      }

      achados.forEach(function (it) {
        var linha = el('div', 'mr-resultado');
        if (it.tipo === 'c') {
          linha.appendChild(el('b', null, tituloCaixa(it.props, ' ')));
          linha.appendChild(el('small', null, [it.props.naoInstalada ? it.props.tipo + " não instalada" : it.props.tipo, it.props.rede ? 'Rede ' + it.props.rede : null, it.props.bairro, it.props.cidade]
            .filter(Boolean).join(' · ')));
        } else {
          linha.appendChild(el('b', null, (it.tipo === 'b' ? 'Bairro ' : '') + it.nome));
          linha.appendChild(el('small', null, it.tipo === 'b'
            ? nomeCidade(it)
            : (it.listaBairros.length ? it.listaBairros.join(', ') : 'Bairro não identificado') + ' · ' + nomeCidade(it)));
        }
        linha.onclick = function () { irPara(it); };
        listaResultados.appendChild(linha);
      });
      listaResultados.classList.add('aberto');
    }

    function irPara(it) {
      listaResultados.classList.remove('aberto');
      if (medindo) alternarMedida(false);
      campo.blur();
      if (it.tipo === 'c') {
        if (!tiposLigados[classeCaixa(it.props)]) alternarTipo(classeCaixa(it.props));
        mapa.flyTo({ center: it.coord, zoom: 17.5 });
        destacar(null);
        cartaoCaixa(it.props, it.coord);
        return;
      }
      var largura = it.bbox[2] - it.bbox[0], altura = it.bbox[3] - it.bbox[1];
      if (largura < 0.002 && altura < 0.002) {
        mapa.flyTo({ center: [(it.bbox[0] + it.bbox[2]) / 2, (it.bbox[1] + it.bbox[3]) / 2], zoom: 16.5 });
      } else {
        mapa.fitBounds(it.bbox, { padding: 60, maxZoom: 17.5 });
      }

      if (it.tipo === 'r') {
        destacar(['all', ['==', ['get', 't'], 'r'], ['==', ['get', 'nome'], it.nome], ['==', ['get', 'cidadeId'], it.cidadeId]]);
        abrirCartao({
          titulo: it.nome,
          linhas: [
            'Bairro: ' + (it.listaBairros.length ? it.listaBairros.join(', ') : 'não identificado'),
            'Cidade: ' + nomeCidade(it)
          ]
        });
      } else {
        destacar(['all', ['==', ['get', 't'], 'r'], ['==', ['get', 'bairro'], it.nome], ['==', ['get', 'cidadeId'], it.cidadeId]]);
        abrirCartao({ titulo: 'Bairro ' + it.nome, linhas: ['Cidade: ' + nomeCidade(it)] });
      }
    }

    var temporizador;
    campo.addEventListener('input', function () {
      clearTimeout(temporizador);
      temporizador = setTimeout(pesquisar, 150);
    });
    campo.addEventListener('focus', function () { if (campo.value) pesquisar(); });
    divMapa.addEventListener('pointerdown', function () { listaResultados.classList.remove('aberto'); });

    if (cidades.length) carregarCidades(cidades);
    else mostrarAviso(opcoes.textoSemCidades || 'As ruas ainda não foram importadas.', 8);
    carregarCaixas();

    // ===== Caixa pelo nome (campo Caixa da O.S.) =====
    var caixaPendente = null;
    function acharCaixa(nome) {
      var k = normalizar(nome).replace(/\s+/g, ' ');
      if (!k) return null;
      return indiceCaixas.filter(function (it) { return normalizar(it.nome).replace(/\s+/g, ' ') === k; })[0] || null;
    }
    // [lon, lat] da caixa, ou null (nome não achado ou caixas ainda carregando).
    function coordenadaCaixa(nome) {
      var it = acharCaixa(nome);
      return it ? it.coord : null;
    }
    // Leva o mapa até a caixa e destaca. Se as caixas ainda não chegaram, faz quando chegarem.
    function irParaCaixa(nome, abrir) {
      if (!indiceCaixas.length) { caixaPendente = { nome: nome, abrir: abrir }; return; }
      caixaPendente = null;
      var it = acharCaixa(nome);
      if (!it) return;
      if (!tiposLigados[classeCaixa(it.props)]) alternarTipo(classeCaixa(it.props));
      mapa.easeTo({ center: it.coord, zoom: Math.max(mapa.getZoom(), 17) });
      if (abrir) cartaoCaixa(it.props, it.coord);
      else quandoPronto(function () { destacarCaixa(it.props.id); });
    }

    // ===== Colegas técnicos (localização compartilhada, só no app) =====
    // Bolinha laranja com as iniciais e o primeiro nome. Tocar abre o cartão
    // com "Como chegar". O botão de pessoas lista quem está no mapa.
    var colegas = [];
    var marcadoresColegas = {};
    var botaoColegas = null;

    function minutosDesde(iso) {
      var t = Date.parse(iso);
      return isFinite(t) ? Math.max(0, Math.round((Date.now() - t) / 60000)) : null;
    }
    function textoTempo(c) {
      var m = minutosDesde(c.data);
      if (m === null) return '';
      return m < 1 ? 'agora' : m === 1 ? 'há 1 minuto' : 'há ' + m + ' minutos';
    }
    function iniciais(nome) {
      var partes = String(nome || '?').trim().split(/\s+/);
      return ((partes[0] || '?')[0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
    }
    function cartaoColega(c) {
      var lat = Number(c.latitude).toFixed(6), lon = Number(c.longitude).toFixed(6);
      var linhas = ['Técnico · posição ' + textoTempo(c)];
      if (c.precisao) linhas.push('Precisão: cerca de ' + Math.round(c.precisao) + ' m');
      abrirCartao({
        titulo: c.nome,
        linhas: linhas,
        botoes: [{
          texto: 'Como chegar',
          acao: function () { abrirLink('https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lon); }
        }]
      });
    }
    function irParaColega(c) {
      if (medindo) alternarMedida(false);
      mapa.flyTo({ center: [c.longitude, c.latitude], zoom: Math.max(mapa.getZoom(), 17) });
      cartaoColega(c);
    }
    function abrirListaColegas() {
      if (!colegas.length) {
        abrirCartao({
          titulo: 'Técnicos no mapa',
          linhas: ['Nenhum colega compartilhando a localização agora.']
        });
        return;
      }
      abrirCartao({ titulo: 'Técnicos no mapa', linhas: [] });
      colegas.forEach(function (c) {
        var linha = el('div', 'mr-resultado');
        linha.appendChild(el('b', null, c.nome));
        linha.appendChild(el('small', null, 'Posição ' + textoTempo(c)));
        linha.onclick = function () { irParaColega(c); };
        cartao.appendChild(linha);
      });
    }
    function atualizarBotaoColegas() {
      if (!botaoColegas) return;
      var badge = botaoColegas.querySelector('b');
      badge.textContent = String(colegas.length);
      badge.style.display = colegas.length ? '' : 'none';
    }
    // lista: [{ usuarioId, nome, latitude, longitude, precisao, data }]
    function definirColegas(lista) {
      colegas = (lista || []).filter(function (c) { return isFinite(c.latitude) && isFinite(c.longitude); });
      var vistos = {};
      colegas.forEach(function (c) {
        var id = String(c.usuarioId);
        vistos[id] = true;
        var m = marcadoresColegas[id];
        if (!m) {
          var div = el('div', 'mr-colega');
          div.appendChild(el('span', 'mr-colega-ic'));
          div.appendChild(el('span', 'mr-colega-nome'));
          m = marcadoresColegas[id] = { marcador: new maplibregl.Marker({ element: div, anchor: 'top' }), div: div, dados: c };
          div.addEventListener('click', function (e) {
            e.stopPropagation();
            irParaColega(m.dados);
          });
        }
        m.dados = c;
        m.div.firstChild.textContent = iniciais(c.nome);
        m.div.lastChild.textContent = String(c.nome).trim().split(/\s+/)[0];
        m.div.classList.toggle('antigo', (minutosDesde(c.data) || 0) >= 5);
        m.div.title = c.nome + ' · ' + textoTempo(c);
        m.marcador.setLngLat([c.longitude, c.latitude]).addTo(mapa);
      });
      Object.keys(marcadoresColegas).forEach(function (id) {
        if (!vistos[id]) { marcadoresColegas[id].marcador.remove(); delete marcadoresColegas[id]; }
      });
      atualizarBotaoColegas();
    }
    if (opcoes.mostrarColegas) {
      mapa.addControl({
        onAdd: function () {
          var grupo = el('div', 'maplibregl-ctrl maplibregl-ctrl-group');
          botaoColegas = el('button', 'mr-colegas-bt');
          botaoColegas.type = 'button';
          botaoColegas.title = 'Técnicos no mapa';
          botaoColegas.setAttribute('aria-label', 'Técnicos no mapa');
          botaoColegas.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
            '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.5" cy="9" r="2.6"/><path d="M15.5 14.2c2.6-.3 4.6 1.3 5 4.3"/></svg><b style="display:none">0</b>';
          botaoColegas.onclick = abrirListaColegas;
          grupo.appendChild(botaoColegas);
          return grupo;
        },
        onRemove: function () {}
      }, 'bottom-right');
    }

    // ===== Reservas de cabo (mapinha da O.S.) =====
    // lista: [{ chave, numero, lat, lon, tipo: 'solicitada'|'colocada', anotacao }]
    var marcadoresReserva = [];
    function definirReservas(lista, selecionada) {
      marcadoresReserva.forEach(function (m) { m.remove(); });
      marcadoresReserva = [];
      (lista || []).forEach(function (rv) {
        if (!isFinite(rv.lat) || !isFinite(rv.lon)) return;
        var div = el('div', 'mr-reserva ' + (rv.tipo === 'colocada' ? 'colocada' : 'solicitada') +
          (selecionada != null && selecionada === rv.chave ? ' selecionada' : ''), String(rv.numero || ''));
        div.title = (rv.tipo === 'colocada' ? 'Reserva colocada' : 'Reserva solicitada') + (rv.anotacao ? ': ' + rv.anotacao : '');
        div.addEventListener('click', function (e) {
          e.stopPropagation();
          if (opcoes.aoTocarReserva) { opcoes.aoTocarReserva(rv); return; }
          abrirCartao({
            titulo: (rv.tipo === 'colocada' ? 'Reserva colocada' : 'Reserva solicitada') + (rv.numero ? ' ' + rv.numero : ''),
            linhas: [rv.anotacao || 'Sem anotação.']
          });
        });
        marcadoresReserva.push(new maplibregl.Marker({ element: div }).setLngLat([rv.lon, rv.lat]).addTo(mapa));
      });
    }
    // Enquadra as reservas (e a rede, se houver) para ver todas juntas.
    function enquadrarReservas(lista) {
      var pts = (lista || []).filter(function (rv) { return isFinite(rv.lat) && isFinite(rv.lon); });
      if (!pts.length) return false;
      var b = new maplibregl.LngLatBounds([pts[0].lon, pts[0].lat], [pts[0].lon, pts[0].lat]);
      pts.forEach(function (rv) { b.extend([rv.lon, rv.lat]); });
      mapa.fitBounds(b, { padding: 50, maxZoom: 17, duration: 0 });
      return true;
    }
    // Leva o mapa até as caixas da rede escolhida na O.S.
    var redePendente = null;
    function enquadrarRede(rede) {
      var k = normalizar(rede || '').trim();
      if (!k) return false;
      if (!indiceCaixas.length) { redePendente = rede; return false; }
      redePendente = null;
      var da = indiceCaixas.filter(function (it) { return normalizar(it.props.rede || '').trim() === k; });
      if (!da.length) return false;
      var b = new maplibregl.LngLatBounds(da[0].coord, da[0].coord);
      da.forEach(function (it) { b.extend(it.coord); });
      mapa.fitBounds(b, { padding: 40, maxZoom: 17, duration: 0 });
      return true;
    }

    return {
      mapa: mapa,
      mostrarAviso: mostrarAviso,
      definirReservas: definirReservas,
      enquadrarReservas: enquadrarReservas,
      enquadrarRede: enquadrarRede,
      recarregar: function () { carregarCidades(cidades); },
      recarregarCaixas: carregarCaixas,
      // Controle "minha localização" (null quando opcoes.localizacao está desligado).
      localizador: localizador || null,
      definirPonto: definirPonto,
      coordenadaCaixa: coordenadaCaixa,
      irParaCaixa: irParaCaixa,
      dados: function () { return dadosAtuais; },
      medir: alternarMedida,
      definirColegas: definirColegas
    };
  }

  window.MapaRuas = { criar: criar, normalizar: normalizar };
})();
