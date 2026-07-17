// Banco de dados simulado em memória (LocalStorage para persistência básica)
const DB_ALUNOS = JSON.parse(localStorage.getItem('db_alunos')) || {};

// Elementos da Interface
const form = document.getElementById('cadastroForm');
const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const imgPreview = document.getElementById('imgPreview');
const cameraStatus = document.getElementById('cameraStatus');
let fotoBase64 = ""; // Armazenará a imagem final (seja da câmera ou upload)

// Inicializa o RA ao carregar a página
document.getElementById('ra').value = 'RA-' + Math.floor(100000 + Math.random() * 900000);

// ==========================================
// 1. INTEGRAÇÃO COM HARDWARE: CÂMERA & UPLOAD
// ==========================================
const btnIniciarCam = document.getElementById('btnIniciarCam');
const btnCapturar = document.getElementById('btnCapturar');
const fileUpload = document.getElementById('fileUpload');

btnIniciarCam.addEventListener('click', async () => {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        video.srcObject = stream;
        video.style.display = 'block';
        imgPreview.style.display = 'none';
        btnCapturar.style.display = 'block';
        cameraStatus.textContent = "Câmera iniciada...";
    } catch (err) {
        alert("Não foi possível acessar a câmera: " + err.message);
    }
});

btnCapturar.addEventListener('click', () => {
    const context = canvas.getContext('2d');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    fotoBase64 = canvas.toDataURL('image/jpeg');
    imgPreview.src = fotoBase64;
    imgPreview.style.display = 'block';
    
    // Desliga a câmera para economizar recursos
    const stream = video.srcObject;
    if (stream) stream.getTracks().forEach(track => track.stop());
    video.style.display = 'none';
    btnCapturar.style.display = 'none';
    cameraStatus.textContent = "Foto capturada via Webcam!";
});

// Alternativa: Upload de Arquivo Local
fileUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(event) {
            fotoBase64 = event.target.result;
            imgPreview.src = fotoBase64;
            imgPreview.style.display = 'block';
            video.style.display = 'none';
            btnCapturar.style.display = 'none';
            cameraStatus.textContent = "Foto carregada do arquivo local.";
        }
        reader.readAsDataURL(file);
    }
});

// ==========================================
// 2. INTEGRAÇÃO API VIACEP (ASSÍNCRONA)
// ==========================================
const cepInput = document.getElementById('cep');
cepInput.addEventListener('blur', async () => {
    const cep = cepInput.value.replace(/\D/g, ''); // Remove caracteres não numéricos
    
    if (cep.length !== 8) {
        alert("CEP inválido. Deve conter 8 dígitos.");
        return;
    }

    try {
        cameraStatus.textContent = "Buscando CEP...";
        const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
        const data = await response.json();

        if (data.erro) {
            alert("CEP não encontrado.");
            limparCamposEndereco();
            return;
        }

        // Preenchimento Automático
        document.getElementById('rua').value = data.logradouro || '';
        document.getElementById('bairro').value = data.bairro || '';
        document.getElementById('cidade').value = data.localidade || '';
        document.getElementById('uf').value = data.uf || '';
        document.getElementById('numero').focus(); // Joga o foco pro próximo campo manual
    } catch (error) {
        alert("Erro ao conectar à API do ViaCEP. Verifique sua conexão.");
    } finally {
        cameraStatus.textContent = fotoBase64 ? "Foto pronta" : "Nenhuma foto capturada";
    }
});

function limparCamposEndereco() {
    document.getElementById('rua').value = '';
    document.getElementById('bairro').value = '';
    document.getElementById('cidade').value = '';
    document.getElementById('uf').value = '';
}

// ==========================================
// 3. LÓGICA DE NEGÓCIO: SALVAR & CALCULAR MÉDIA
// ==========================================
form.addEventListener('submit', (e) => {
    e.preventDefault();

    const ra = document.getElementById('ra').value;
    
    // Coleta de Notas e Validação Manual (Garantia extra além do HTML5)
    const notas = {
        'Matemática': parseFloat(document.getElementById('notaMat').value),
        'Português': parseFloat(document.getElementById('notaPort').value),
        'Ciências': parseFloat(document.getElementById('notaCien').value),
        'História': parseFloat(document.getElementById('notaHist').value)
    };

    // Cálculo da Média Aritmética
    const totalNotas = Object.values(notas).reduce((acc, nota) => acc + nota, 0);
    const mediaFinal = totalNotas / Object.keys(notas).length;

    // Definição de Status
    let status = "";
    if (mediaFinal >= 7.0) status = "APROVADO";
    else if (mediaFinal >= 5.0) status = "RECUPERAÇÃO";
    else status = "REPROVADO";

    // Estruturação do Objeto do Aluno
    const aluno = {
        ra: ra,
        nome: document.getElementById('nome').value,
        serie: document.getElementById('serie').value,
        filiacao: document.getElementById('filiacao').value,
        foto: fotoBase64 || "https://via.placeholder.com/120x150?text=Sem+Foto",
        endereco: {
            cep: cepInput.value,
            rua: document.getElementById('rua').value,
            bairro: document.getElementById('bairro').value,
            cidade: document.getElementById('cidade').value,
            uf: document.getElementById('uf').value,
            numero: document.getElementById('numero').value,
            complemento: document.getElementById('complemento').value
        },
        notas: notas,
        media: mediaFinal.toFixed(1),
        status: status
    };

    // Salva no Objeto Global e no LocalStorage
    DB_ALUNOS[ra] = aluno;
    localStorage.setItem('db_alunos', JSON.stringify(DB_ALUNOS));

    alert(`Aluno salvo com sucesso! RA: ${ra}`);
    exibirBoletim(aluno);
    
    // Reseta o formulário e gera novo RA para o próximo cadastro
    form.reset();
    imgPreview.style.display = 'none';
    fotoBase64 = "";
    document.getElementById('ra').value = 'RA-' + Math.floor(100000 + Math.random() * 900000);
});

// ==========================================
// 4. EMISSÃO DO BOLETIM (RELATÓRIO)
// ==========================================
const btnBuscar = document.getElementById('btnBuscar');
btnBuscar.addEventListener('click', () => {
    const raBusca = document.getElementById('buscaRA').value.trim();
    if (DB_ALUNOS[raBusca]) {
        exibirBoletim(DB_ALUNOS[raBusca]);
    } else {
        alert("Aluno não encontrado com o RA informado.");
        document.getElementById('boletimArea').style.display = 'none';
    }
});

function exibirBoletim(aluno) {
    const area = document.getElementById('boletimArea');
    area.style.display = 'block';

    document.getElementById('bolFoto').src = aluno.foto;
    document.getElementById('bolRA').textContent = aluno.ra;
    document.getElementById('bolNome').textContent = aluno.nome;
    document.getElementById('bolSerie').textContent = aluno.serie;
    document.getElementById('bolFiliacao').textContent = aluno.filiacao;
    
    const end = aluno.endereco;
    document.getElementById('bolEndereco').textContent = `${end.rua}, Nº ${end.numero} ${end.complemento ? '- ' + end.complemento : ''} - Bairro: ${end.bairro}, ${end.cidade}/${end.uf} (CEP: ${end.cep})`;

    // Renderiza a tabela de notas dinamicamente
    const tbody = document.getElementById('bolNotasCorpo');
    tbody.innerHTML = "";
    for (const [materia, nota] of Object.entries(aluno.notas)) {
        tbody.innerHTML += `<tr><td>${materia}</td><td>${nota.toFixed(1)}</td></tr>`;
    }

    document.getElementById('bolMedia').textContent = aluno.media;
    
    const statusEl = document.getElementById('bolStatus');
    statusEl.textContent = aluno.status;
    statusEl.className = `status ${aluno.status}`; // Aplica a cor condicional (CSS)

    // Esconde a lista de alunos se estiver visível
    document.getElementById('listaAlunosArea').style.display = 'none';
}

// ==========================================
// 5. LISTAGEM DE ALUNOS CADASTRADOS
// ==========================================
const btnVerAlunos = document.getElementById('btnVerAlunos');
btnVerAlunos.addEventListener('click', exibirListaAlunos);

function exibirListaAlunos() {
    const listaAlunosArea = document.getElementById('listaAlunosArea');
    const listaAlunosUl = document.getElementById('listaAlunos');
    const boletimArea = document.getElementById('boletimArea');

    // Esconde o boletim se estiver visível
    boletimArea.style.display = 'none';
    listaAlunosUl.innerHTML = ''; // Limpa a lista antes de preencher

    if (Object.keys(DB_ALUNOS).length === 0) {
        listaAlunosUl.innerHTML = '<li>Nenhum aluno cadastrado ainda.</li>';
    } else {
        for (const ra in DB_ALUNOS) {
            const aluno = DB_ALUNOS[ra];
            const li = document.createElement('li');
            li.innerHTML = `RA: ${aluno.ra} - ${aluno.nome} 
                            <button type="button" class="secondary" onclick="exibirBoletim(DB_ALUNOS['${aluno.ra}'])" style="margin-left: 10px; width: auto;">Ver Boletim</button>`;
            listaAlunosUl.appendChild(li);
        }
    }
    listaAlunosArea.style.display = 'block';
}