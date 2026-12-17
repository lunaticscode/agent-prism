# Agent Prism

일을 여러 에이전트에게 나눠 맡기는 Claude Code 스킬 **herdr-team**과, 이 스킬이 시작한 에이전트의 상태를 보여 주는 [Herdr](https://herdr.dev) mod입니다.

![Agent Prism](preview.png)

[English](README.md)

| 보이는 모습 | 뜻 |
|---|---|
| 🌈 무지개 | 작업 중 |
| 🟢 초록 체크 | 완료 (약 30초 깜빡임) |
| 🟡 흔들리는 노랑 | 내 답을 기다리는 중 |
| 🔴 깜빡이는 빨강 | 오류 |

## 설치

**둘 다 설치** (권장: 스킬이 패널에 내용을 채웁니다)

```sh
git clone https://github.com/lunaticscode/agent-prism.git
mkdir -p ~/.claude/skills
cp -R agent-prism/skills/herdr-team ~/.claude/skills/
sh ~/.claude/skills/herdr-team/scripts/install-prism.sh install
```

`herdr-team` 스킬이 이미 있으면 먼저 다른 곳으로 옮기세요. Windows에서는 Git Bash에서 실행합니다.

**mod만 설치:** 에이전트에게 이렇게 요청하세요.

> Read ~/.config/herdr-app/AGENTS.md, then add this mod: github.com/lunaticscode/agent-prism

실행 기록이 생기기 전까지 패널은 비어 있습니다. [스킬 없이 쓰기](#스킬-없이-쓰기)를 참고하세요.

| 있는 것 | 쓸 수 있는 것 |
|---|---|
| Claude Code | 서브에이전트로 나누기 |
| + [herdr-core](https://herdr.dev)(`hc`), hc 터미널 안에서 Claude Code 실행 | 지켜보고 개입할 수 있는 팀 에이전트 |
| + herdr-app, 파이썬 3 | Agent Prism 패널 |

## 사용

```
/herdr-team 인증 모듈 보안 리뷰랑 성능 리뷰를 따로 해줘
/herdr-team --max 2 src/api 테스트 보강하고 README 갱신해줘
/herdr-team --perm auto --yes 주문 API에 환불 기능을 추가해줘
```

나눌 만한 일인지 먼저 판단합니다. 나누기로 하면 근거와 계획을 보여 주고 확인을 받은 뒤, 에이전트를 실행하고 결과를 검증해 보고합니다. 답변은 사용자의 언어로 합니다.

| 옵션 | 효과 |
|---|---|
| `--perm auto\|edits\|ask` | 권한 모드를 미리 정해 첫 질문을 건너뜁니다 |
| `--yes` | 계획 확인을 건너뜁니다 (권한 질문은 그대로) |
| `--max N` | 동시에 띄울 에이전트 수 (기본 4, 최대 6) |

나누면 한 세션에서 할 때보다 토큰을 훨씬 많이 씁니다. 작은 수정보다는 오래 걸리거나 서로 독립적인 일에 쓰세요.

## 스킬 없이 쓰기

어떤 스크립트나 스킬이든 패널에 내용을 보낼 수 있습니다.

```sh
H=~/.config/herdr-app/mods/agent-prism/hook.sh
sh $H start "환불 기능" '[{"name":"api-impl","kind":"team","model":"sonnet","role":"API 구현"}]'
hc run --bg --name api-impl claude "..."   # 이름이 같아야 합니다
sh $H finish
```

서브에이전트는 `"kind":"sub"`으로 적고, Agent 호출의 `description`을 이름과 똑같이 씁니다.

- 사이드바에 두려면 [RECIPE.md](RECIPE.md)의 블록을 레이아웃에 추가합니다. 없으면 탭 옆 패널로 열립니다.
- 언어: `herdr-app do agent-prism.lang:ko` (`en`, `auto`)

## 건드리는 것

mod는 `hc`를 실행하고, `~/.claude/projects`의 서브에이전트 정보를 읽고, `~/.claude/agent-prism`을 읽고 씁니다. 네트워크는 쓰지 않습니다.

업데이트는 `git pull` 후 스킬을 다시 복사하고 `install-prism.sh update`를 실행합니다(기존 파일은 백업됩니다). 지우려면 `~/.config/herdr-app/mods/agent-prism`, `~/.claude/skills/herdr-team`, `~/.claude/agent-prism`을 삭제합니다.

## 제한

- macOS에서 만들고 시험했습니다. Windows 대응은 되어 있지만 실제 PC에서는 아직 시험하지 않았습니다.
- WSL 안에서 실행한 Claude Code는 패널에서 지원하지 않습니다.

## 유료판 Agent PrismDeck

이 버전은 무료이고 앞으로도 MIT 라이선스입니다. [Agent PrismDeck](https://agent-prismdeck.pages.dev)(9달러, 한 번 결제)에는 다음이 더 있습니다.

- 에이전트별 지시, 답변, 명령, 결과를 실시간으로 보기
- 최대 4개를 위아래나 좌우로 나눠 보기
- Claude Code 팀원도 패널에 표시
- 팀원과 서브에이전트를 하나씩 또는 한꺼번에 종료

## 개발

`mods/agent-prism/`을 고친 뒤 `sh scripts/sync.sh`로 스킬에 복사합니다.

[MIT](LICENSE) © lunaticscode
