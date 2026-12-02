/**
 * Teste ponta a ponta da recusa de solicitação e do banimento (back #83, app #38).
 *
 * Roda contra `npm run web` (http://localhost:8081) e uma API acessível em E2E_API_URL (o mesmo
 * backend que o app usa via EXPO_PUBLIC_API_URL). Cada pessoa usa um contexto de navegador
 * próprio, com sessão própria.
 *
 * Limite do react-native-web: `Alert.alert` é vazio (não exibe nada), então ações que dependem
 * de uma confirmação por Alert (recusar, banir) são feitas pela API, e o teste confere o efeito
 * na interface de quem é afetado.
 *
 * Uso:
 *   E2E_API_URL=http://127.0.0.1:8000 E2E_ADMIN_EMAIL=... E2E_ADMIN_PASSWORD=... \
 *   npx playwright test --config=scripts/playwright.e2e.config.ts
 * Pré-requisitos: backend descartável (nunca produção: o teste cria contas e bane uma delas),
 * com limite de tentativas desligado ou folgado, e uma conta de administrador.
 */
import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from "@playwright/test";

const APP_URL = "http://localhost:8081";
const API_URL = process.env.E2E_API_URL ?? "http://127.0.0.1:8000";
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;
const PASSWORD = "senha-super-secreta";
const BANNED_MESSAGE = "Esta conta foi suspensa pela moderação do SquadUp.";
// Capturas dos momentos-chave, para conferência visual (fora do git: test-results/ é ignorado).
const SHOTS = "test-results/e2e/capturas";

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  throw new Error("Defina E2E_ADMIN_EMAIL e E2E_ADMIN_PASSWORD (conta admin do banco de teste).");
}

interface Account {
  name: string;
  email: string;
  token: string;
  id: string;
}

let api: APIRequestContext;

test.beforeAll(async () => {
  api = await playwrightRequest.newContext({ baseURL: API_URL });
});

test.afterAll(async () => {
  await api.dispose();
});

async function login(email: string, password: string): Promise<string> {
  const response = await api.post("/auth/login", { data: { email, password } });
  expect(response.status(), `login de ${email}`).toBe(200);
  return (await response.json()).access_token as string;
}

async function createAccount(name: string): Promise<Account> {
  const email = `e2e-${name.toLowerCase().split(" ")[0]}-${Date.now()}@example.com`;
  const register = await api.post("/auth/register", {
    data: {
      name,
      email,
      password: PASSWORD,
      age: 27,
      location: "Rio de Janeiro, RJ",
      favorite_sports: ["football"],
    },
  });
  expect(register.status(), `cadastro de ${name}`).toBe(201);
  const token = await login(email, PASSWORD);
  const me = await api.get("/users/me", { headers: auth(token) });
  return { name, email, token, id: (await me.json()).id };
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function openApp(browser: Browser, account: Account): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: 393, height: 852 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto(APP_URL);
  await expect(page.getByText("Conecte-se. Jogue. Repita.")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Já tenho conta" }).click();
  await page.getByLabel("E-mail").fill(account.email);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Partidas próximas")).toBeVisible({ timeout: 30_000 });
  return page;
}

async function openMatch(page: Page, title: string) {
  await page.getByText(title).first().click();
  await expect(page.getByText("Organizador", { exact: true })).toBeVisible({ timeout: 15_000 });
}

test.describe.configure({ mode: "serial" });

test("organizador recusa a solicitação e o solicitante não pode pedir de novo", async ({
  browser,
}) => {
  const organizer = await createAccount("Ana Organizadora");
  const requester = await createAccount("Bruno Solicitante");
  const title = `E2E recusa ${Date.now()}`;
  const created = await api.post("/matches", {
    headers: auth(organizer.token),
    data: {
      sport: "football",
      title,
      location: "Arena E2E",
      date: "2026-12-20",
      time: "19:00:00",
      max_participants: 10,
      level: "intermediate",
      requires_approval: true,
    },
  });
  expect(created.status()).toBe(201);
  const matchId = (await created.json()).id as string;

  // Solicitante pede para entrar pela interface.
  const requesterPage = await openApp(browser, requester);
  await openMatch(requesterPage, title);
  await requesterPage.getByRole("button", { name: "Participar" }).click();
  await expect(requesterPage.getByRole("button", { name: "Cancelar solicitação" })).toBeVisible({
    timeout: 15_000,
  });

  // Organizador vê o pedido com as duas ações.
  const organizerPage = await openApp(browser, organizer);
  await openMatch(organizerPage, title);
  await expect(organizerPage.getByText(requester.name)).toBeVisible({ timeout: 15_000 });
  await expect(organizerPage.getByRole("button", { name: "Recusar" })).toBeVisible();
  await expect(organizerPage.getByRole("button", { name: "Aprovar" })).toBeVisible();
  await organizerPage.getByRole("button", { name: "Recusar" }).scrollIntoViewIfNeeded();
  await organizerPage.screenshot({ path: `${SHOTS}/1-organizador-pedido-pendente.png` });

  // A confirmação é um Alert (vazio na web): a recusa em si vai pela API, como o app faria.
  const reject = await api.post(`/matches/${matchId}/participants/${requester.id}/reject`, {
    headers: auth(organizer.token),
  });
  expect(reject.status()).toBe(200);

  // O polling da tela de detalhes (10 s) atualiza os dois lados sem ação do usuário.
  await expect(requesterPage.getByText("Solicitação recusada pelo organizador")).toBeVisible({
    timeout: 20_000,
  });
  await expect(requesterPage.getByRole("button", { name: "Participar" })).toHaveCount(0);
  await requesterPage.screenshot({ path: `${SHOTS}/2-solicitante-recusado.png` });
  await expect(organizerPage.getByRole("button", { name: "Recusar" })).toHaveCount(0, {
    timeout: 20_000,
  });
  await expect(organizerPage.getByText(requester.name)).toHaveCount(0);

  // A API recusa um novo pedido do mesmo usuário.
  const retry = await api.post(`/matches/${matchId}/join`, { headers: auth(requester.token) });
  expect(retry.status()).toBe(400);
  expect((await retry.json()).detail.code).toBe("REQUEST_REJECTED");

  // A partida some de "Minhas partidas" para quem foi recusado.
  await requesterPage.goto(APP_URL);
  await expect(requesterPage.getByText("Partidas próximas")).toBeVisible({ timeout: 30_000 });
  await requesterPage.getByRole("tab", { name: /^Minhas partidas/ }).click();
  await expect(requesterPage.getByText("As que você organiza e as de que participa")).toBeVisible({
    timeout: 15_000,
  });
  // A lista fica vazia. Não dá para procurar o título no DOM: o react-native-web mantém a aba
  // Início montada por baixo da aba ativa, e o cartão da partida continua lá.
  await expect(requesterPage.getByText("Nenhuma partida por aqui")).toBeVisible();
  const myMatches = await api.get("/users/me/matches", { headers: auth(requester.token) });
  expect(await myMatches.json()).toEqual([]);

  await requesterPage.context().close();
  await organizerPage.context().close();
});

test("conta banida é desconectada e não consegue entrar de novo", async ({ browser }) => {
  const reporter = await createAccount("Davi Denunciante");
  const banned = await createAccount("Carla Banida");
  const adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);

  // Usuária banida está com o app aberto e a sessão ativa.
  const bannedPage = await openApp(browser, banned);

  const report = await api.post("/reports", {
    headers: auth(reporter.token),
    data: {
      reported_user_id: banned.id,
      reason: "violence",
      description: "Agressão durante a partida (teste E2E).",
    },
  });
  expect(report.status()).toBe(201);
  // A moderação pela interface confirma por Alert (vazio na web): decisão pela API do admin.
  const ban = await api.patch(`/reports/${(await report.json()).id}`, {
    headers: auth(adminToken),
    data: { action: "ban" },
  });
  expect(ban.status()).toBe(200);
  expect((await ban.json()).status).toBe("banned");

  // Sem nenhuma ação da usuária: rotas públicas (lista de partidas) tratam a conta banida como
  // anônima, mas o polling autenticado de "Minhas partidas" (30 s) recebe 403 ACCOUNT_BANNED,
  // e o app encerra a sessão.
  const bannedResponse = bannedPage.waitForResponse(
    (r) => r.url().includes("/users/me/matches") && r.status() === 403,
    { timeout: 45_000 }
  );
  const body = await (await bannedResponse).json();
  expect(body.detail.code).toBe("ACCOUNT_BANNED");
  await expect(bannedPage.getByText("Conecte-se. Jogue. Repita.")).toBeVisible({
    timeout: 15_000,
  });

  // Tentar entrar de novo mostra o motivo na tela de login.
  await bannedPage.getByRole("button", { name: "Já tenho conta" }).click();
  await bannedPage.getByLabel("E-mail").fill(banned.email);
  await bannedPage.getByLabel("Senha").fill(PASSWORD);
  await bannedPage.getByRole("button", { name: "Entrar" }).click();
  await expect(bannedPage.getByText(BANNED_MESSAGE)).toBeVisible({ timeout: 15_000 });
  await bannedPage.screenshot({ path: `${SHOTS}/3-login-conta-suspensa.png` });

  // O token antigo, ainda dentro da validade, também deixou de valer.
  const me = await api.get("/users/me", { headers: auth(banned.token) });
  expect(me.status()).toBe(403);
});
