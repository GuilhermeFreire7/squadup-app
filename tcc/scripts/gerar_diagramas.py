"""Gera os diagramas do TCC: casos de uso (UML), mapa de navegação e entidade-relacionamento.

Uso: python tcc/scripts/gerar_diagramas.py (requer matplotlib)
Saída: tcc/assets/casos-de-uso.png, tcc/assets/navegacao.png e tcc/assets/er-diagrama.pdf
"""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import Circle, Ellipse, FancyArrowPatch, FancyBboxPatch, Polygon, Rectangle  # noqa: E402

ASSETS = Path(__file__).resolve().parent.parent / "assets"
FONT = "Arial"
LINE = "#333333"
FILL = "#EFEFEF"
FRAME = "#777777"

plt.rcParams["font.family"] = FONT


def new_canvas(width, height):
    fig = plt.figure(figsize=(width, height), dpi=300)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, width)
    ax.set_ylim(0, height)
    ax.set_aspect("equal")
    ax.axis("off")
    return fig, ax


# ---------------------------------------------------------------- casos de uso


def draw_actor(ax, x, y, name):
    """Boneco UML centrado em (x, y). Devolve o ponto de ligação (mão direita)."""
    ax.add_patch(Circle((x, y + 0.45), 0.14, fill=False, lw=1.2, ec=LINE))
    ax.plot([x, x], [y + 0.31, y - 0.08], color=LINE, lw=1.2)
    ax.plot([x - 0.26, x + 0.26], [y + 0.18, y + 0.18], color=LINE, lw=1.2)
    ax.plot([x, x - 0.2], [y - 0.08, y - 0.4], color=LINE, lw=1.2)
    ax.plot([x, x + 0.2], [y - 0.08, y - 0.4], color=LINE, lw=1.2)
    ax.text(x, y - 0.56, name, ha="center", va="center", fontsize=10)
    return x + 0.3, y + 0.18


def draw_generalization(ax, x, y_from, y_to):
    """Seta de generalização UML (linha cheia, ponta triangular vazada) na vertical."""
    direction = 1 if y_to > y_from else -1
    base = y_to - direction * 0.2
    ax.plot([x, x], [y_from, base], color=LINE, lw=1.1)
    ax.add_patch(
        Polygon([[x - 0.11, base], [x + 0.11, base], [x, y_to]], closed=True, fc="white", ec=LINE, lw=1.1)
    )


def use_case_diagram():
    width, height = 7.0, 10.0
    fig, ax = new_canvas(width, height)

    box_left, box_right = 2.55, 6.85
    ax.add_patch(Rectangle((box_left, 0.3), box_right - box_left, 9.5, fill=False, ec=LINE, lw=1.2))
    ax.text((box_left + box_right) / 2, 9.58, "SquadUp", ha="center", va="center", fontsize=11, fontweight="bold")

    organizer_cases = ["Aprovar solicitação\nde participação", "Encerrar partida"]
    user_cases = [
        "Cadastrar-se",
        "Autenticar-se",
        "Editar perfil",
        "Buscar partidas",
        "Visualizar detalhes da partida",
        "Criar partida",
        "Participar de partida",
        "Cancelar participação",
        "Consultar minhas partidas",
        "Conversar no chat da partida",
        "Visualizar perfil de usuário",
        "Avaliar participante",
        "Denunciar usuário",
    ]
    admin_cases = ["Moderar denúncia"]

    cases = organizer_cases + user_cases + admin_cases
    top, step = 9.05, 0.555
    centers = [top - i * step for i in range(len(cases))]
    cx, ew, eh = 4.75, 3.55, 0.44
    for label, cy in zip(cases, centers):
        ax.add_patch(Ellipse((cx, cy), ew, eh, fc=FILL, ec=LINE, lw=1.0))
        ax.text(cx, cy, label, ha="center", va="center", fontsize=9, linespacing=0.95)

    actor_x = 0.85
    organizer_y = (centers[0] + centers[1]) / 2
    user_y = (centers[2] + centers[len(organizer_cases) + len(user_cases) - 1]) / 2
    admin_y = centers[-1] + 0.1

    org_hand = draw_actor(ax, actor_x, organizer_y, "Organizador")
    user_hand = draw_actor(ax, actor_x, user_y, "Usuário")
    admin_hand = draw_actor(ax, actor_x, admin_y, "Administrador")

    def associate(hand, cy):
        ax.plot([hand[0], cx - ew / 2], [hand[1], cy], color=LINE, lw=0.8)

    for cy in centers[: len(organizer_cases)]:
        associate(org_hand, cy)
    for cy in centers[len(organizer_cases) : len(organizer_cases) + len(user_cases)]:
        associate(user_hand, cy)
    for cy in centers[-len(admin_cases) :]:
        associate(admin_hand, cy)

    # Organizador e Administrador especializam Usuário.
    draw_generalization(ax, actor_x, organizer_y - 0.68, user_y + 0.62)
    draw_generalization(ax, actor_x, admin_y + 0.62, user_y - 0.68)

    fig.savefig(ASSETS / "casos-de-uso.png", dpi=300, facecolor="white")
    plt.close(fig)


# ---------------------------------------------------------------- navegação


def node(ax, x, y, label, w=1.3, h=0.5, fill=FILL, dashed=False):
    ax.add_patch(
        FancyBboxPatch(
            (x - w / 2, y - h / 2),
            w,
            h,
            boxstyle="round,pad=0.02,rounding_size=0.08",
            fc=fill,
            ec=LINE,
            lw=1.0,
            ls="--" if dashed else "-",
        )
    )
    ax.text(x, y, label, ha="center", va="center", fontsize=8.5, linespacing=0.95)
    return {"x": x, "y": y, "w": w, "h": h}


def anchor(n, side):
    if side == "top":
        return n["x"], n["y"] + n["h"] / 2
    if side == "bottom":
        return n["x"], n["y"] - n["h"] / 2
    if side == "left":
        return n["x"] - n["w"] / 2, n["y"]
    return n["x"] + n["w"] / 2, n["y"]


def arrow(ax, start, end, dashed=False):
    ax.add_patch(
        FancyArrowPatch(
            start,
            end,
            arrowstyle="-|>",
            mutation_scale=9,
            color=LINE,
            lw=0.9,
            ls="--" if dashed else "-",
            shrinkA=0,
            shrinkB=1,
        )
    )


def group(ax, x0, y0, x1, y1, title):
    ax.add_patch(Rectangle((x0, y0), x1 - x0, y1 - y0, fill=False, ec=FRAME, lw=0.9))
    ax.text(x0 + 0.1, y1 - 0.18, title, ha="left", va="center", fontsize=9, fontweight="bold", color="#444444")


def navigation_map():
    width, height = 8.0, 7.3
    fig, ax = new_canvas(width, height)

    # Fluxo de autenticação (pilha de telas para quem não está autenticado).
    # A moldura vai de 5,6 a 7,15; as caixas (altura 0,5) ficam entre 5,77 e 6,91.
    group(ax, 0.2, 5.6, 7.8, 7.15, "Usuário não autenticado")
    welcome = node(ax, 1.15, 6.34, "Boas-vindas")
    login = node(ax, 3.3, 6.66, "Login")
    register = node(ax, 3.3, 6.02, "Cadastro")
    setup = node(ax, 5.55, 6.02, "Configuração\ndo perfil")
    arrow(ax, anchor(welcome, "right"), anchor(login, "left"))
    arrow(ax, anchor(welcome, "right"), anchor(register, "left"))
    arrow(ax, anchor(register, "right"), anchor(setup, "left"))

    # Transição para a área autenticada.
    arrow(ax, (7.0, 5.6), (7.0, 5.3))
    ax.text(6.9, 5.45, "sessão iniciada", ha="right", va="center", fontsize=8, style="italic")

    # Área autenticada: barra de abas e telas empilhadas sobre ela.
    group(ax, 0.2, 0.15, 7.8, 5.3, "Usuário autenticado")
    ax.add_patch(Rectangle((0.3, 4.38), 7.4, 0.62, fc="#FAFAFA", ec=FRAME, lw=0.8, ls=":"))
    ax.text(7.62, 4.69, "abas", ha="right", va="center", fontsize=7.5, style="italic", color="#555555")
    tab_y = 4.69
    home = node(ax, 1.0, tab_y, "Início", w=1.15, h=0.42)
    search = node(ax, 2.4, tab_y, "Busca", w=1.15, h=0.42)
    create = node(ax, 3.8, tab_y, "Criar partida", w=1.15, h=0.42)
    mine = node(ax, 5.2, tab_y, "Minhas\npartidas", w=1.15, h=0.42)
    profile = node(ax, 6.6, tab_y, "Meu perfil", w=1.0, h=0.42)

    filters = node(ax, 1.0, 3.45, "Filtros\n(modal)", w=1.15)
    detail = node(ax, 3.25, 3.45, "Detalhes da partida", w=1.75)
    edit = node(ax, 5.35, 3.45, "Editar perfil", w=1.15)
    admin = node(ax, 6.85, 3.45, "Painel\nadministrativo", w=1.2)

    chat = node(ax, 1.0, 2.2, "Chat da\npartida", w=1.15)
    public = node(ax, 3.25, 2.2, "Perfil público", w=1.3)
    rating_list = node(ax, 5.15, 2.2, "Avaliar\nparticipantes", w=1.3)
    report_detail = node(ax, 6.85, 2.2, "Detalhes da\ndenúncia", w=1.2)

    report = node(ax, 3.25, 0.85, "Denunciar\nusuário", w=1.3)
    rate = node(ax, 5.15, 0.85, "Avaliar\nparticipante", w=1.3)

    arrow(ax, anchor(home, "bottom"), anchor(filters, "top"))
    for tab in (home, search, create, mine):
        start = anchor(tab, "bottom")
        end = (detail["x"] + (start[0] - detail["x"]) * 0.35, detail["y"] + detail["h"] / 2)
        arrow(ax, start, end)
    arrow(ax, (profile["x"] - 0.25, profile["y"] - profile["h"] / 2), anchor(edit, "top"))
    arrow(ax, (profile["x"] + 0.25, profile["y"] - profile["h"] / 2), anchor(admin, "top"))

    arrow(ax, (detail["x"] - 0.7, detail["y"] - detail["h"] / 2), anchor(chat, "top"))
    arrow(ax, anchor(detail, "bottom"), anchor(public, "top"))
    arrow(ax, (detail["x"] + 0.7, detail["y"] - detail["h"] / 2), anchor(rating_list, "top"))
    arrow(ax, anchor(admin, "bottom"), anchor(report_detail, "top"))
    arrow(ax, anchor(public, "bottom"), anchor(report, "top"))
    arrow(ax, anchor(rating_list, "bottom"), anchor(rate, "top"))

    ax.text(6.95, 4.05, "somente\nadministrador", ha="left", va="center", fontsize=7, style="italic", color="#555555")

    fig.savefig(ASSETS / "navegacao.png", dpi=300, facecolor="white")
    plt.close(fig)


# ---------------------------------------------------------------- entidade-relacionamento

ER_FONT = 7.2
ER_ROW = 0.19
ER_PAD = 0.05
HEADER_FILL = "#DCDCDC"

# Tabelas e colunas conforme os modelos SQLModel da API (squadup-back/app/models).
ER_TABLES = {
    "USERS": [
        ("string", "id", "PK"),
        ("string", "name", ""),
        ("string", "email", "UK"),
        ("string", "hashed_password", ""),
        ("string", "photo_url", ""),
        ("int", "age", ""),
        ("string", "location", ""),
        ("string", "bio", ""),
        ("json", "favorite_sports", ""),
        ("enum", "level", ""),
        ("bool", "is_verified", ""),
        ("enum", "role", ""),
        ("datetime", "created_at", ""),
    ],
    "MATCHES": [
        ("string", "id", "PK"),
        ("string", "organizer_id", "FK"),
        ("enum", "sport", ""),
        ("string", "title", ""),
        ("string", "description", ""),
        ("string", "location", ""),
        ("float", "latitude", ""),
        ("float", "longitude", ""),
        ("date", "date", ""),
        ("time", "time", ""),
        ("int", "max_participants", ""),
        ("enum", "level", ""),
        ("bool", "allow_beginners", ""),
        ("bool", "requires_approval", ""),
        ("enum", "status", ""),
    ],
    "PARTICIPANTS": [
        ("string", "user_id", "PK, FK"),
        ("string", "match_id", "PK, FK"),
        ("enum", "status", ""),
    ],
    "RATINGS": [
        ("string", "id", "PK"),
        ("string", "rater_user_id", "FK"),
        ("string", "rated_user_id", "FK"),
        ("string", "match_id", "FK"),
        ("int", "punctuality", ""),
        ("int", "respect", ""),
        ("int", "behavior", ""),
        ("int", "presence", ""),
        ("int", "overall", ""),
        ("string", "comment", ""),
        ("datetime", "created_at", ""),
    ],
    "MESSAGES": [
        ("string", "id", "PK"),
        ("string", "sender_id", "FK"),
        ("string", "match_id", "FK"),
        ("string", "text", ""),
        ("enum", "type", ""),
        ("datetime", "created_at", ""),
    ],
    "REPORTS": [
        ("string", "id", "PK"),
        ("string", "reporter_user_id", "FK"),
        ("string", "reported_user_id", "FK"),
        ("string", "match_id", "FK"),
        ("enum", "reason", ""),
        ("string", "description", ""),
        ("enum", "status", ""),
        ("datetime", "created_at", ""),
    ],
    "REFRESH_TOKENS": [
        ("string", "id", "PK"),
        ("string", "user_id", "FK"),
        ("string", "token_hash", "UK"),
        ("datetime", "expires_at", ""),
        ("bool", "revoked", ""),
        ("datetime", "created_at", ""),
    ],
    "PUSH_TOKENS": [
        ("string", "id", "PK"),
        ("string", "user_id", "FK"),
        ("string", "token", "UK"),
        ("string", "device_id", ""),
        ("datetime", "created_at", ""),
    ],
}


def column_widths():
    """Largura de cada coluna (tipo, nome, chave), medida no texto mais longo de todas as tabelas."""
    fig = plt.figure(dpi=300)
    renderer = fig.canvas.get_renderer()

    def measure(text, weight="normal"):
        t = fig.text(0, 0, text, fontsize=ER_FONT, fontweight=weight)
        width = t.get_window_extent(renderer).width / fig.dpi
        t.remove()
        return width

    rows = [row for table in ER_TABLES.values() for row in table]
    widths = [max(measure(row[i], "bold" if i == 2 else "normal") for row in rows) + 2 * ER_PAD for i in range(3)]
    plt.close(fig)
    return widths


def table_height(name):
    return (len(ER_TABLES[name]) + 1) * ER_ROW


class Table:
    def __init__(self, name, x, top, widths):
        self.name, self.x, self.top, self.widths = name, x, top, widths
        self.width = sum(widths)
        self.bottom = top - table_height(name)

    @property
    def right(self):
        return self.x + self.width

    def row_y(self, column):
        index = [row[1] for row in ER_TABLES[self.name]].index(column)
        return self.top - (index + 1.5) * ER_ROW

    def draw(self, ax):
        ax.add_patch(Rectangle((self.x, self.top - ER_ROW), self.width, ER_ROW, fc=HEADER_FILL, ec=LINE, lw=0.8))
        ax.text(
            self.x + self.width / 2,
            self.top - ER_ROW / 2,
            self.name,
            ha="center",
            va="center",
            fontsize=ER_FONT,
            fontweight="bold",
        )
        body = self.top - ER_ROW
        ax.add_patch(Rectangle((self.x, self.bottom), self.width, body - self.bottom, fc="white", ec=LINE, lw=0.8))
        for i, (kind, column, key) in enumerate(ER_TABLES[self.name]):
            y = body - (i + 0.5) * ER_ROW
            if i:
                ax.plot([self.x, self.right], [y + ER_ROW / 2] * 2, color="#BBBBBB", lw=0.4)
            x = self.x
            ax.text(x + ER_PAD, y, kind, ha="left", va="center", fontsize=ER_FONT, color="#555555")
            x += self.widths[0]
            ax.text(x + ER_PAD, y, column, ha="left", va="center", fontsize=ER_FONT)
            x += self.widths[1]
            ax.text(x + ER_PAD, y, key, ha="left", va="center", fontsize=ER_FONT, fontweight="bold")
        for offset in (self.widths[0], self.widths[0] + self.widths[1]):
            ax.plot([self.x + offset] * 2, [self.bottom, body], color="#BBBBBB", lw=0.4)


def cardinality(ax, point, direction, kind):
    """Símbolo da notação pé de galinha junto à tabela. `direction` aponta da tabela para a linha."""
    px, py = point
    dx, dy = direction
    nx, ny = -dy, dx

    def at(along, across=0.0):
        return px + dx * along + nx * across, py + dy * along + ny * across

    def bar(along):
        a, b = at(along, 0.055), at(along, -0.055)
        ax.plot([a[0], b[0]], [a[1], b[1]], color=LINE, lw=0.9, zorder=3)

    def ring(along):
        ax.add_patch(Circle(at(along), 0.033, fc="white", ec=LINE, lw=0.9, zorder=4))

    if kind == "one":
        bar(0.07)
        bar(0.11)
    elif kind == "zero_or_one":
        bar(0.07)
        ring(0.14)
    else:  # zero_or_many
        apex = at(0.11)
        for across in (0.06, 0.0, -0.06):
            foot = at(0.0, across)
            ax.plot([apex[0], foot[0]], [apex[1], foot[1]], color=LINE, lw=0.9, zorder=3)
        ring(0.165)


def relationship(ax, points, start_kind, end_kind, label=None, label_at=None, label_ha="center"):
    xs, ys = zip(*points)
    ax.plot(xs, ys, color=LINE, lw=0.9, zorder=2)

    def unit(a, b):
        length = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
        return (b[0] - a[0]) / length, (b[1] - a[1]) / length

    cardinality(ax, points[0], unit(points[0], points[1]), start_kind)
    cardinality(ax, points[-1], unit(points[-1], points[-2]), end_kind)
    if label:
        ax.text(*label_at, label, ha=label_ha, va="bottom", fontsize=ER_FONT - 0.6, style="italic", zorder=5)


def er_diagram():
    widths = column_widths()
    tw = sum(widths)
    outer, inner = 0.36, 0.56
    x_left = outer
    x_center = x_left + tw + inner
    x_right = x_center + tw + inner
    width = x_right + tw + outer

    # Posições medidas a partir do topo; convertidas para o sistema do matplotlib depois.
    users_top = 0.1
    matches_top = users_top + table_height("USERS") + 0.55
    left_low = matches_top + table_height("PARTICIPANTS") + 0.35
    right_low = matches_top + table_height("MESSAGES") + 0.35
    legend_top = matches_top + table_height("MATCHES") + 0.2
    height = max(left_low + table_height("RATINGS"), right_low + table_height("REPORTS"), legend_top + 0.75) + 0.1

    fig, ax = new_canvas(width, height)
    tables = {
        "USERS": Table("USERS", x_center, height - users_top, widths),
        "REFRESH_TOKENS": Table("REFRESH_TOKENS", x_left, height - users_top, widths),
        "PUSH_TOKENS": Table("PUSH_TOKENS", x_right, height - users_top, widths),
        "MATCHES": Table("MATCHES", x_center, height - matches_top, widths),
        "PARTICIPANTS": Table("PARTICIPANTS", x_left, height - matches_top, widths),
        "RATINGS": Table("RATINGS", x_left, height - left_low, widths),
        "MESSAGES": Table("MESSAGES", x_right, height - matches_top, widths),
        "REPORTS": Table("REPORTS", x_right, height - right_low, widths),
    }
    for table in tables.values():
        table.draw(ax)

    users, matches = tables["USERS"], tables["MATCHES"]
    label_dy = 0.07  # acima dos símbolos de cardinalidade, que se estendem 0,06 pol. em torno da linha

    # Tabelas ligadas apenas ao usuário, na mesma linha de USERS.
    y = tables["REFRESH_TOKENS"].row_y("user_id")
    relationship(
        ax, [(users.x, y), (tables["REFRESH_TOKENS"].right, y)], "one", "zero_or_many",
        "possui", ((users.x + tables["REFRESH_TOKENS"].right) / 2, y + label_dy),
    )
    y = tables["PUSH_TOKENS"].row_y("user_id")
    relationship(
        ax, [(users.right, y), (tables["PUSH_TOKENS"].x, y)], "one", "zero_or_many",
        "registra", ((users.right + tables["PUSH_TOKENS"].x) / 2, y + label_dy),
    )

    # USERS organiza MATCHES.
    cx = users.x + users.width / 2
    relationship(
        ax, [(cx, users.bottom), (cx, matches.top)], "one", "zero_or_many",
        "organiza", (cx + 0.1, (users.bottom + matches.top) / 2 - 0.05), label_ha="left",
    )

    # USERS liga-se às tabelas associativas pelos canais externos; MATCHES, pelos internos.
    upper = tables["REFRESH_TOKENS"].bottom - 0.32
    lower = upper - 0.34
    for side, far, near, far_label, near_label in (
        ("left", "RATINGS", "PARTICIPANTS", "avalia / é avaliado", "participa"),
        ("right", "REPORTS", "MESSAGES", "denuncia / é denunciado", "envia"),
    ):
        far_t, near_t = tables[far], tables[near]
        if side == "left":
            start_x, edge, far_ch, near_ch = users.x, far_t.x, far_t.x - 0.3, near_t.x - 0.22
        else:
            start_x, edge, far_ch, near_ch = users.right, far_t.right, far_t.right + 0.3, near_t.right + 0.22
        columns = ER_TABLES[far]
        far_y = (far_t.row_y(columns[1][1]) + far_t.row_y(columns[2][1])) / 2
        near_y = near_t.row_y("user_id" if near == "PARTICIPANTS" else "sender_id")
        middle = far_t.x + far_t.width / 2
        relationship(
            ax, [(start_x, upper), (far_ch, upper), (far_ch, far_y), (edge, far_y)], "one", "zero_or_many",
            far_label, (middle, upper + label_dy),
        )
        relationship(
            ax, [(start_x, lower), (near_ch, lower), (near_ch, near_y), (edge, near_y)], "one", "zero_or_many",
            near_label, (middle, lower + label_dy),
        )

    for name, label, kind in (
        ("PARTICIPANTS", "tem", "one"),
        ("RATINGS", "origina", "one"),
        ("MESSAGES", "contém", "one"),
        ("REPORTS", "referencia", "zero_or_one"),
    ):
        t = tables[name]
        y = t.row_y("match_id")
        if t.x < matches.x:
            start, end = (matches.x, y), (t.right, y)
        else:
            start, end = (matches.right, y), (t.x, y)
        relationship(ax, [start, end], kind, "zero_or_many", label, ((start[0] + end[0]) / 2, y + label_dy))

    # Legenda da notação.
    top = height - legend_top
    ax.text(matches.x, top, "Notação (pé de galinha):", ha="left", va="center", fontsize=ER_FONT - 0.4, fontweight="bold")
    for i, (kind, text) in enumerate(
        (("one", "exatamente um"), ("zero_or_one", "zero ou um"), ("zero_or_many", "zero ou muitos"))
    ):
        y = top - 0.2 * (i + 1)
        ax.plot([matches.x, matches.x + 0.4], [y, y], color=LINE, lw=0.9, zorder=2)
        cardinality(ax, (matches.x + 0.4, y), (-1, 0), kind)
        ax.text(matches.x + 0.5, y, text, ha="left", va="center", fontsize=ER_FONT - 0.4)

    fig.savefig(ASSETS / "er-diagrama.pdf", facecolor="white")
    plt.close(fig)


if __name__ == "__main__":
    plt.rcParams["pdf.fonttype"] = 42
    use_case_diagram()
    navigation_map()
    er_diagram()
    print("Diagramas gerados em", ASSETS)
