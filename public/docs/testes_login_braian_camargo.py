"""
DISCIPLINA: Testes de Software (TDS)
ALUNO(A): Braian Kleber Camargo
ATIVIDADE: Suíte de Testes Automatizados - Tela de Login
DATA: 27/11/2026

DESCRIÇÃO TÉCNICA:
Este arquivo é autocontido (inclui o módulo base de autenticação no topo,
conforme permitido pelo enunciado) e implementa a suíte de testes unitários
cobrindo os 6 cenários obrigatórios (CT-01 a CT-06) com validações via assert
e isolamento de estado entre os testes.
"""

# ==============================================================================
# 1. MÓDULO BASE DA APLICAÇÃO (equivalente ao auth.py)
# Descrição: Sistema básico de autenticação com controle de tentativas e bloqueio.
# ==============================================================================

# Simulação de banco de dados em memória contendo e-mails e senhas válidas
USUARIOS_DB = {
    "admin@empresa.com": "Admin@123",
    "douglas.senac@empresa.com": "Tds@2026",
    "aluno@senac.com": "Senha@Forte1",
}

# Controle em memória da quantidade de tentativas falhas consecutivas por e-mail
TENTATIVAS_FALHAS = {}


def autenticar_usuario(email: str, senha: str) -> dict:
    """
    Autentica um usuário aplicando as regras de negócio da tela de login.

    Regras de Negócio:
    1. Campos 'email' e 'senha' não podem ser nulos, vazios ou conter apenas espaços.
    2. O e-mail deve conter '@' e '.'.
    3. Senha deve ter no mínimo 8 caracteres.
    4. Se o usuário errar a senha 3 vezes, a conta fica 'BLOQUEADA'.
    5. Retornos esperados:
       - Sucesso: {"status": "SUCESSO", "mensagem": "Login efetuado com sucesso."}
       - Erro de formato: {"status": "ERRO_FORMATO", "mensagem": "..."}
       - Credenciais incorretas: {"status": "ERRO_CREDENCIAS", "mensagem": "..."}
       - Bloqueio: {"status": "CONTA_BLOQUEADA", "mensagem": "Conta bloqueada por excesso de tentativas."}
    """
    # Regra 1: Validação de campos nulos, vazios ou compostos apenas por espaços em branco
    if not email or not email.strip() or not senha or not senha.strip():
        return {"status": "ERRO_FORMATO", "mensagem": "E-mail e senha são obrigatórios."}

    # Regra 2: Validação básica de formato de e-mail (exige '@' e '.')
    if "@" not in email or "." not in email:
        return {"status": "ERRO_FORMATO", "mensagem": "Formato de e-mail inválido."}

    # Regra 3: Validação de comprimento mínimo da senha (8 caracteres)
    if len(senha) < 8:
        return {"status": "ERRO_FORMATO", "mensagem": "A senha deve ter no mínimo 8 caracteres."}

    # Regra 4 (pré-checagem): Se já atingiu 3 ou mais erros, bloqueia antes de validar senha
    if TENTATIVAS_FALHAS.get(email, 0) >= 3:
        return {"status": "CONTA_BLOQUEADA", "mensagem": "Conta bloqueada por excesso de tentativas."}

    # Regra 5: Validação das credenciais contra o banco em memória
    if email in USUARIOS_DB and USUARIOS_DB[email] == senha:
        # Ao acertar, zera o contador de tentativas falhas da conta
        TENTATIVAS_FALHAS[email] = 0
        return {"status": "SUCESSO", "mensagem": "Login efetuado com sucesso."}
    else:
        # Ao errar credenciais (e-mail inexistente ou senha inválida), incrementa o contador
        TENTATIVAS_FALHAS[email] = TENTATIVAS_FALHAS.get(email, 0) + 1
        if TENTATIVAS_FALHAS[email] >= 3:
            return {"status": "CONTA_BLOQUEADA", "mensagem": "Conta bloqueada por excesso de tentativas."}
        return {
            "status": "ERRO_CREDENCIAS",
            "mensagem": f"Senha incorreta. Tentativa {TENTATIVAS_FALHAS[email]} de 3.",
        }


# ==============================================================================
# 2. SUÍTE DE TESTES UNITÁRIOS (CT-01 A CT-06)
# ==============================================================================

def test_login_sucesso():
    """
    CT-01 | Caminho Feliz (Login com sucesso)
    Objetivo: Validar que um usuário cadastrado, com e-mail válido e senha correta,
    recebe o status 'SUCESSO' e mantém o contador de falhas zerado.
    """
    print("Executando CT-01: Caminho Feliz...")
    email_teste = "admin@empresa.com"
    TENTATIVAS_FALHAS[email_teste] = 0  # Garante isolamento do estado antes do teste

    resposta = autenticar_usuario(email_teste, "Admin@123")
    assert resposta["status"] == "SUCESSO", f"Esperava SUCESSO, obteve {resposta['status']}"
    assert TENTATIVAS_FALHAS[email_teste] == 0, "Contador de falhas deve permanecer zerado após login válido"
    print("-> CT-01: PASSOU ✅")


def test_senha_incorreta():
    """
    CT-02 | Senha Incorreta (Credenciais inválidas)
    Objetivo: Validar que uma senha errada, porém dentro do formato mínimo (>= 8 chars),
    retorna 'ERRO_CREDENCIAS' e contabiliza 1 tentativa falha no controle de bloqueio.
    """
    print("Executando CT-02: Senha Incorreta...")
    email_teste = "admin@empresa.com"
    TENTATIVAS_FALHAS[email_teste] = 0  # Zera tentativas anteriores para evitar falso bloqueio

    resposta = autenticar_usuario(email_teste, "SenhaErrada1")
    assert resposta["status"] == "ERRO_CREDENCIAS", f"Esperava ERRO_CREDENCIAS, obteve {resposta['status']}"
    assert TENTATIVAS_FALHAS[email_teste] == 1, "Deveria registrar exatamente 1 tentativa falha"
    print("-> CT-02: PASSOU ✅")


def test_campos_vazios():
    """
    CT-03 | Campos em Branco (Entrada nula/espaços)
    Objetivo: Garantir que entradas compostas apenas por espaços ou strings vazias
    sejam barradas na validação de formato com status 'ERRO_FORMATO'.
    """
    print("Executando CT-03: Campos Vazios...")
    resposta = autenticar_usuario(" ", "")
    assert resposta["status"] == "ERRO_FORMATO", f"Esperava ERRO_FORMATO, obteve {resposta['status']}"

    # Validação complementar para múltiplos espaços no e-mail e senha nula
    resposta_espacos = autenticar_usuario("   ", "   ")
    assert resposta_espacos["status"] == "ERRO_FORMATO", "Espaços em branco devem retornar ERRO_FORMATO"
    print("-> CT-03: PASSOU ✅")


def test_formato_email_invalido():
    """
    CT-04 | Formato Inválido (E-mail sem '@' ou '.')
    Objetivo: Verificar que a regra de formato de e-mail rejeita textos sem '@' ou '.'
    antes mesmo de consultar o banco de usuários, retornando 'ERRO_FORMATO'.
    """
    print("Executando CT-04: Formato de E-mail Inválido...")
    resposta = autenticar_usuario("adminempresa", "Admin@123")
    assert resposta["status"] == "ERRO_FORMATO", f"Esperava ERRO_FORMATO, obteve {resposta['status']}"
    print("-> CT-04: PASSOU ✅")


def test_senha_menor_que_oito_caracteres():
    """
    CT-05 | Borda de Senha Curta (< 8 caracteres)
    Objetivo: Testar o limite mínimo de comprimento da senha (regra de negócio >= 8).
    Uma senha com 5 caracteres ('12345') deve falhar na validação com 'ERRO_FORMATO'.
    """
    print("Executando CT-05: Senha Curta (< 8 caracteres)...")
    resposta = autenticar_usuario("aluno@senac.com", "12345")
    assert resposta["status"] == "ERRO_FORMATO", f"Esperava ERRO_FORMATO, obteve {resposta['status']}"
    print("-> CT-05: PASSOU ✅")


def test_bloqueio_apos_tres_tentativas():
    """
    CT-06 | Bloqueio por Força Bruta (3 erros consecutivos)
    Objetivo: Simular 3 falhas consecutivas de senha no mesmo e-mail, garantindo que
    a 3ª falha bloqueie a conta ('CONTA_BLOQUEADA') e que uma 4ª tentativa, mesmo
    com a senha correta, continue bloqueada.
    """
    print("Executando CT-06: Bloqueio por Força Bruta...")
    email_teste = "aluno@senac.com"
    TENTATIVAS_FALHAS[email_teste] = 0  # Garante ambiente limpo antes do ataque simulado

    # 1ª e 2ª tentativas erradas ainda devem permitir tentar novamente (ERRO_CREDENCIAS)
    resp1 = autenticar_usuario(email_teste, "SenhaErrada1")
    assert resp1["status"] == "ERRO_CREDENCIAS", f"Na 1ª tentativa esperava ERRO_CREDENCIAS, obteve {resp1['status']}"

    resp2 = autenticar_usuario(email_teste, "SenhaErrada2")
    assert resp2["status"] == "ERRO_CREDENCIAS", f"Na 2ª tentativa esperava ERRO_CREDENCIAS, obteve {resp2['status']}"

    # 3ª tentativa errada -> deve disparar o bloqueio imediato da conta
    resp3 = autenticar_usuario(email_teste, "SenhaErrada3")
    assert resp3["status"] == "CONTA_BLOQUEADA", f"Na 3ª tentativa esperava CONTA_BLOQUEADA, obteve {resp3['status']}"

    # 4ª tentativa -> mesmo informando a senha correta, a conta deve permanecer bloqueada
    resp4 = autenticar_usuario(email_teste, "Senha@Forte1")
    assert resp4["status"] == "CONTA_BLOQUEADA", "Conta bloqueada deveria rejeitar mesmo com a senha correta"
    print("-> CT-06: PASSOU ✅")


def rodar_bateria_completa():
    """Executa sequencialmente todos os 6 cenários de teste obrigatórios."""
    print("=" * 55)
    print("INICIANDO SUÍTE DE TESTES UNITÁRIOS DE AUTENTICAÇÃO")
    print("=" * 55)
    test_login_sucesso()
    test_senha_incorreta()
    test_campos_vazios()
    test_formato_email_invalido()
    test_senha_menor_que_oito_caracteres()
    test_bloqueio_apos_tres_tentativas()
    print("=" * 55)
    print("TODOS OS 6 TESTES PASSARAM COM SUCESSO! 🚀")
    print("=" * 55)


if __name__ == "__main__":
    rodar_bateria_completa()
