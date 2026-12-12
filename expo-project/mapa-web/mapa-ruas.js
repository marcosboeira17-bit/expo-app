/*
 * Mapa de ruas do InfraSystem.
 * Usado pela tela /Mapa do web e, copiado, pela tela de mapa do app.
 * Depende do MapLibre GL JS (window.maplibregl).
 * Dados: © colaboradores do OpenStreetMap (ODbL).
 */
(function () {
  'use strict';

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
      '.mr-topo{position:absolute;top:10px;left:10px;right:10px;z-index:2;display:flex;flex-direction:column;gap:8px;pointer-events:none}',
      '.mr-cidades{display:flex;gap:6px;overflow-x:auto;pointer-events:auto}',
      '.mr-cidade{border:0;border-radius:18px;padding:6px 14px;background:#fff;color:#0b2559;font-weight:600;font-size:14px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);cursor:pointer}',
      '.mr-cidade.ativa{background:' + CORES.destaque + ';color:#0b2033}',
      '.mr-busca{pointer-events:auto;position:relative;max-width:460px}',
      '.mr-abas{display:inline-flex;background:#fff;border-radius:12px;padding:3px;margin-bottom:6px;box-shadow:0 2px 6px rgba(0,0,0,.3)}',
      '.mr-aba{border:0;background:none;border-radius:9px;padding:6px 12px;font-size:14px;font-weight:600;color:#0b2559;cursor:pointer}',
      '.mr-aba.ativa{background:#0b2559;color:#fff}',
      '.mr-contagem{padding:7px 14px;font-size:12px;color:#6b7488;background:#f6f8fb}',
      '.mr-botoes{display:flex;gap:8px}',
      '.mr-botao.secundario{background:#1f6fd1}',
      '.mr-busca input{width:100%;box-sizing:border-box;border:0;border-radius:12px;padding:10px 14px;font-size:15px;box-shadow:0 2px 6px rgba(0,0,0,.3);outline:none}',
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
    campo.placeholder = 'Pesquisar rua ou bairro';
    campo.setAttribute('autocomplete', 'off');
    var listaResultados = el('div', 'mr-resultados');

    // Abas da pesquisa: ruas e bairros, ou caixas.
    var modoBusca = 'ruas';
    var abas = el('div', 'mr-abas');
    var abaRuas = el('button', 'mr-aba ativa', 'Ruas e bairros');
    var abaCaixas = el('button', 'mr-aba', 'Buscar caixa');
    abaRuas.type = abaCaixas.type = 'button';
    abaRuas.onclick = function () { trocarModo('ruas'); };
    abaCaixas.onclick = function () { trocarModo('caixas'); };
    abas.appendChild(abaRuas);
    abas.appendChild(abaCaixas);
    abas.style.display = 'none';
    busca.appendChild(abas);
    busca.appendChild(campo);
    busca.appendChild(listaResultados);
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

    var cidades = opcoes.cidades || [];
    var cidadeAtual = null;
    var dadosAtuais = null;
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
      bounds: cidades.length ? cidades[0].bbox : REGIAO,
      fitBoundsOptions: { padding: 20 },
      maxZoom: 19.5,
      minZoom: 9,
      attributionControl: { compact: true },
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
      mapa.addControl(new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: true
      }), 'bottom-right');
    }

    // ===== Caixas de fibra (CTO, FTTB, torres) =====
    var CORES_CAIXA = ['match', ['get', 'tipo'], 'FTTB', '#b57edc', 'Torre', '#f2a33a', '#3ecf8e'];
    var caixasVisiveis = true;
    var indiceCaixas = [];

    function adicionarCamadasCaixas() {
      mapa.addSource('caixas', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        cluster: true,
        clusterMaxZoom: 15,
        clusterRadius: 45
      });
      mapa.addLayer({
        id: 'caixas-grupo', type: 'circle', source: 'caixas', filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#2f9e6e',
          'circle-radius': ['step', ['get', 'point_count'], 15, 10, 19, 50, 24],
          'circle-stroke-color': 'rgba(127,224,176,0.45)',
          'circle-stroke-width': 5
        }
      });
      mapa.addLayer({
        id: 'caixas-grupo-num', type: 'symbol', source: 'caixas', filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-allow-overlap': true },
        paint: { 'text-color': '#ffffff' }
      });
      mapa.addLayer({
        id: 'caixas', type: 'circle', source: 'caixas', filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': CORES_CAIXA,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 4, 16, 7, 19, 11],
          'circle-stroke-color': '#0f121b',
          'circle-stroke-width': 2
        }
      });
      mapa.addLayer({
        id: 'caixas-destaque', type: 'circle', source: 'caixas',
        filter: ['==', ['get', 'id'], -1],
        paint: {
          'circle-color': 'rgba(255,216,77,0.25)',
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 12, 16, 16, 19, 22],
          'circle-stroke-color': '#ffd84d',
          'circle-stroke-width': 3
        }
      });
      mapa.addLayer({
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
          var aplicar = function () {
            if (!mapa.getSource('caixas')) adicionarCamadasCaixas();
            mapa.getSource('caixas').setData(geojson);
          };
          quandoPronto(aplicar);
          indiceCaixas = geojson.features.map(function (f) {
            var p = f.properties || {};
            return {
              tipo: 'c', nome: p.nome, props: p, coord: f.geometry.coordinates,
              textoBusca: normalizar([p.nome, p.rede, p.tipo].join(' '))
            };
          });
          desenharCidades();
          if (indiceCaixas.length) {
            abas.style.display = 'inline-flex';
            if (!cidades.length) trocarModo('caixas');
          }
        })
        .catch(function (erro) {
          mostrarAviso('Não foi possível carregar as caixas: ' + (erro && erro.message ? erro.message : erro), 6);
        });
    }

    function alternarCaixas() {
      caixasVisiveis = !caixasVisiveis;
      ['caixas-grupo', 'caixas-grupo-num', 'caixas', 'caixas-destaque', 'caixas-nomes'].forEach(function (id) {
        if (mapa.getLayer(id)) mapa.setLayoutProperty(id, 'visibility', caixasVisiveis ? 'visible' : 'none');
      });
      desenharCidades();
    }

    function trocarModo(modo) {
      modoBusca = modo;
      abaRuas.classList.toggle('ativa', modo === 'ruas');
      abaCaixas.classList.toggle('ativa', modo === 'caixas');
      campo.placeholder = modo === 'caixas' ? 'Nome da caixa (ex.: IN1-12)' : 'Pesquisar rua ou bairro';
      campo.value = '';
      listaResultados.classList.remove('aberto');
      campo.focus();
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

    function cartaoCaixa(p, coord) {
      var linhas = ['Tipo: ' + p.tipo];
      if (p.portasTotal != null) {
        linhas.push('Portas: ' + (p.portasLivres != null ? p.portasLivres + ' disponíveis de ' : '') + p.portasTotal);
      }
      if (p.rede) linhas.push('Rede: ' + p.rede);
      if (p.olt) linhas.push('OLT: ' + p.olt);
      if (p.cidade) linhas.push('Cidade: ' + p.cidade);
      var botoes = [];
      if (coord) {
        var lat = coord[1].toFixed(6), lon = coord[0].toFixed(6);
        linhas.push('Local: ' + lat + ', ' + lon);
        botoes.push({
          texto: 'Como chegar',
          acao: function () { abrirLink('https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lon); }
        });
      }
      abrirCartao({ titulo: (p.tipo === 'Torre' ? 'TORRE - ' : 'CAIXA - ') + p.nome, linhas: linhas, botoes: botoes });
      destacarCaixa(p.id);
    }

    function mostrarAviso(texto, segundos) {
      aviso.textContent = texto;
      aviso.style.display = texto ? 'block' : 'none';
      if (texto && segundos) {
        setTimeout(function () { if (aviso.textContent === texto) aviso.style.display = 'none'; }, segundos * 1000);
      }
    }

    function desenharCidades() {
      barraCidades.innerHTML = '';
      cidades.forEach(function (c) {
        var b = el('button', 'mr-cidade' + (cidadeAtual && cidadeAtual.id === c.id ? ' ativa' : ''), c.nome);
        b.type = 'button';
        b.onclick = function () { abrirCidade(c); };
        barraCidades.appendChild(b);
      });
      if (indiceCaixas.length) {
        var bc = el('button', 'mr-cidade' + (caixasVisiveis ? ' ativa' : ''), (caixasVisiveis ? '● ' : '○ ') + 'Caixas');
        bc.type = 'button';
        bc.title = 'Mostrar ou esconder as caixas de fibra';
        bc.onclick = alternarCaixas;
        barraCidades.appendChild(bc);
      }
    }

    function montarIndice(geojson) {
      var porNome = {};
      geojson.features.forEach(function (f) {
        var p = f.properties || {};
        if (p.t !== 'r' && p.t !== 'b') return;
        if (!p.nome) return;
        var chave = p.t + ':' + p.nome;
        var item = porNome[chave];
        if (!item) {
          item = porNome[chave] = {
            tipo: p.t, nome: p.nome, busca: normalizar(p.nome),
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

    function abrirCidade(cidade) {
      cidadeAtual = cidade;
      desenharCidades();
      fecharCartao();
      campo.value = '';
      listaResultados.classList.remove('aberto');
      carregando.classList.add('ativo');

      Promise.resolve(opcoes.carregarCidade(cidade))
        .then(function (geojson) {
          // Ignora a resposta de uma cidade que já não está selecionada.
          if (cidadeAtual !== cidade) return;
          dadosAtuais = geojson;
          var aplicar = function () {
            mapa.getSource('dados').setData(geojson);
            mapa.fitBounds(cidade.bbox, { padding: 20, animate: false });
          };
          quandoPronto(aplicar);
          montarIndice(geojson);
        })
        .catch(function (erro) {
          mostrarAviso('Não foi possível carregar ' + cidade.nome + ': ' + (erro && erro.message ? erro.message : erro), 8);
        })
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
          var bt = el('button', 'mr-botao secundario', b.texto);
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
          Promise.resolve(opcoes.aoEditarBairro(info.rua, cidadeAtual)).then(function (mudou) {
            if (mudou) {
              mostrarAviso('Bairro atualizado.', 3);
              abrirCidade(cidadeAtual);
            }
          });
        };
        cartao.appendChild(botao);
      }
      cartao.classList.add('aberto');
    }

    // Toque numa rua: mostra nome, bairro e cidade.
    mapa.on('click', function (e) {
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
      if (!achados.length) { fecharCartao(); return; }
      var rua = achados[0].properties;
      destacar(rua.nome ? ['all', ['==', ['get', 't'], 'r'], ['==', ['get', 'nome'], rua.nome]] : ['==', ['get', 'id'], rua.id]);
      abrirCartao({
        titulo: rua.nome || 'Rua sem nome',
        linhas: [
          'Bairro: ' + (rua.bairro || 'não identificado'),
          'Cidade: ' + cidadeAtual.nome + (cidadeAtual.uf ? ' - ' + cidadeAtual.uf : '')
        ],
        rua: rua
      });
    });

    mapa.on('mouseenter', 'ruas', function () { mapa.getCanvas().style.cursor = 'pointer'; });
    mapa.on('mousemove', function (e) {
      if (!mapa.getLayer('caixas')) return;
      var sobre = mapa.queryRenderedFeatures(e.point, { layers: ['caixas', 'caixas-grupo'] }).length > 0;
      if (sobre) mapa.getCanvas().style.cursor = 'pointer';
    });
    mapa.on('mouseleave', 'ruas', function () { mapa.getCanvas().style.cursor = ''; });

    // Pesquisa por rua ou bairro (sem acento, várias palavras).
    function pesquisar() {
      var termos = normalizar(campo.value).split(/\s+/).filter(Boolean);
      listaResultados.innerHTML = '';
      if (!termos.length) { listaResultados.classList.remove('aberto'); return; }

      var confere = function (it) {
        return termos.every(function (t) { return it.textoBusca.indexOf(t) >= 0; });
      };
      var achados;
      if (modoBusca === 'caixas') {
        var inicio = normalizar(campo.value).replace(/\s+/g, '');
        var todas = indiceCaixas.filter(confere);
        // Primeiro as que começam com o que foi digitado.
        todas.sort(function (a, b) {
          var pa = normalizar(a.nome).replace(/\s+/g, '').indexOf(inicio) === 0 ? 0 : 1;
          var pb = normalizar(b.nome).replace(/\s+/g, '').indexOf(inicio) === 0 ? 0 : 1;
          return pa - pb || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true });
        });
        listaResultados.appendChild(el('div', 'mr-contagem',
          todas.length === 1 ? '1 caixa encontrada' : todas.length + ' caixas encontradas' + (todas.length > 50 ? ' (mostrando 50)' : '')));
        achados = todas.slice(0, 50);
      } else {
        achados = indiceBusca.filter(confere).slice(0, 40);
      }

      if (!achados.length) {
        listaResultados.appendChild(el('div', 'mr-resultado', modoBusca === 'caixas'
          ? 'Nenhuma caixa com esse nome'
          : 'Nada encontrado' + (cidadeAtual ? ' em ' + cidadeAtual.nome : '')));
      }

      achados.forEach(function (it) {
        var linha = el('div', 'mr-resultado');
        if (it.tipo === 'c') {
          linha.appendChild(el('b', null, (it.props.tipo === 'Torre' ? 'Torre ' : 'Caixa ') + it.nome));
          linha.appendChild(el('small', null, [it.props.tipo, it.props.rede ? 'Rede ' + it.props.rede : null, it.props.cidade]
            .filter(Boolean).join(' · ')));
        } else {
          linha.appendChild(el('b', null, (it.tipo === 'b' ? 'Bairro ' : '') + it.nome));
          linha.appendChild(el('small', null, it.tipo === 'b'
            ? cidadeAtual.nome
            : (it.listaBairros.length ? it.listaBairros.join(', ') : 'Bairro não identificado')));
        }
        linha.onclick = function () { irPara(it); };
        listaResultados.appendChild(linha);
      });
      listaResultados.classList.add('aberto');
    }

    function irPara(it) {
      listaResultados.classList.remove('aberto');
      campo.blur();
      if (it.tipo === 'c') {
        if (!caixasVisiveis) alternarCaixas();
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
        destacar(['all', ['==', ['get', 't'], 'r'], ['==', ['get', 'nome'], it.nome]]);
        abrirCartao({
          titulo: it.nome,
          linhas: [
            'Bairro: ' + (it.listaBairros.length ? it.listaBairros.join(', ') : 'não identificado'),
            'Cidade: ' + cidadeAtual.nome + (cidadeAtual.uf ? ' - ' + cidadeAtual.uf : '')
          ]
        });
      } else {
        destacar(['all', ['==', ['get', 't'], 'r'], ['==', ['get', 'bairro'], it.nome]]);
        abrirCartao({ titulo: 'Bairro ' + it.nome, linhas: ['Cidade: ' + cidadeAtual.nome] });
      }
    }

    var temporizador;
    campo.addEventListener('input', function () {
      clearTimeout(temporizador);
      temporizador = setTimeout(pesquisar, 150);
    });
    campo.addEventListener('focus', function () { if (campo.value) pesquisar(); });
    divMapa.addEventListener('pointerdown', function () { listaResultados.classList.remove('aberto'); });

    var inicial = cidades.filter(function (c) { return c.id === opcoes.cidadeInicialId; })[0] || cidades[0];
    if (inicial) abrirCidade(inicial);
    else mostrarAviso(opcoes.textoSemCidades || 'As ruas ainda não foram importadas.', 8);
    carregarCaixas();

    return {
      mapa: mapa,
      mostrarAviso: mostrarAviso,
      recarregar: function () { if (cidadeAtual) abrirCidade(cidadeAtual); },
      recarregarCaixas: carregarCaixas,
      dados: function () { return dadosAtuais; }
    };
  }

  window.MapaRuas = { criar: criar, normalizar: normalizar };
})();
