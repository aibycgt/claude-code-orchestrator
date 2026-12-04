# Claude Code CLI Agent Skills

[English](README.md) | **Türkçe**

Claude Code'un kodlama, inceleme ve ikinci görüş görevlerini harici terminal yapay zekâ ajan CLI'larına başsız (headless) olarak devretmesini sağlayan, sıfır bağımlılıklı bir **Claude Code skill** koleksiyonu ve platformlar arası Node.js watchdog çalıştırıcısı (`cli-runner`).

## Nasıl Çalışır

Desteklenen her CLI, Claude Code'a ne zaman devredeceğini öğreten hafif bir `SKILL.md` dosyasına sahiptir; bu yapı paylaşılan bir Node.js çalıştırıcısı (`skills/cli-runner/scripts/agent-run.mjs`) ve CLI'a özel adaptörler (`skills/cli-runner/scripts/adapters/*.mjs`) ile eşleştirilmiştir. Çalıştırıcı CLI ikili dosyasını çözümler (mümkün olduğunda Windows npm `.cmd` sarmalayıcılarını açar), duvar saati ve sessizlik watchdog'larını uygular, çıktıları `.agent-runs/` altında toplar (`.git/info/exclude` ile otomatik hariç tutulur), isteğe bağlı `--verify` kontrollerini çalıştırır ve Claude Code'un incelemesi için kompakt bir `changed=`, `leaks=` ve yanıt sonu özeti yazdırır.

## Uyumluluk

| CLI | Skill | Test Durumu |
| --- | --- | --- |
| `agy` | `agy-cli` | Çalıştırıcı + kimlik doğrulama kontrolü doğrulandı; model çağrısı sağlayıcı yapılandırmasına bağlıdır |
| `codex` | `codex-cli` | Çalıştırıcı + kimlik doğrulama kontrolü doğrulandı; model çağrısı sağlayıcı yapılandırmasına bağlıdır |
| `gemini` | `gemini-cli` | Gerçek ortamda kuruldu ve çalıştırıldı: çalıştırıcı ve kimlik doğrulama algılama doğrulandı; kimlik bilgisi olmadan başarılı model çağrısı yok |
| `qwen` | `qwen-cli` | Gerçek ortamda kuruldu ve çalıştırıldı: çalıştırıcı ve kimlik doğrulama algılama doğrulandı; kimlik bilgisi olmadan başarılı model çağrısı yok |
| `opencode` | `opencode-cli` | Gerçek ortamda kuruldu ve çalıştırıldı: çalıştırıcı ve kimlik doğrulama algılama doğrulandı; kimlik bilgisi olmadan başarılı model çağrısı yok |
| `aider` | `aider-cli` | Gerçek ortamda kuruldu ve çalıştırıldı: çalıştırıcı ve kimlik doğrulama algılama doğrulandı; kimlik bilgisi olmadan başarılı model çağrısı yok |
| `cursor` | `cursor-cli` | Gerçek ortamda kuruldu ve çalıştırıldı: başlatıcı atlama (launcher bypass) ve kimlik doğrulama algılama doğrulandı; oturum açmadan model çağrısı yok |
| `claude` | `claude-cli` | Uçtan uca doğrulandı (gerçek model yanıtı) |
| `copilot` | `copilot-cli` | Uçtan uca doğrulandı (gerçek model yanıtı) |
| `amp` | `amp-cli` | Gerçek ortamda kuruldu ve çalıştırıldı: çalıştırıcı, oturum ön kontrolü (preflight) ve kimlik doğrulama algılama doğrulandı; test sırasında model çağrısı servis tarafında (ağ zaman aşımı) başarısız oldu |
| `crush` | `crush-cli` | Gerçek ortamda kuruldu ve çalıştırıldı: çalıştırıcı ve kimlik doğrulama algılama doğrulandı; yapılandırılmış sağlayıcı olmadan model çağrısı yok |
| `goose` | `goose-cli` | Gerçek ortamda kuruldu ve çalıştırıldı: çalıştırıcı ve kimlik doğrulama algılama doğrulandı; yapılandırılmış sağlayıcı olmadan model çağrısı yok |
| `droid` | `droid-cli` | Gerçek ortamda kuruldu ve çalıştırıldı: çalıştırıcı ve kimlik doğrulama algılama doğrulandı; oturum açmadan model çağrısı yok |

## Dokümantasyon

- [Türkçe Kurulum Rehberi](docs/tr/kurulum.md)
- [Documentation Index](docs/README.md)
- [Getting Started](docs/getting-started.md)
- [How It Works](docs/how-it-works.md)
- [Runner Reference](docs/runner-reference.md)
- [CLI Matrix](docs/cli-matrix.md)
- [Workflows](docs/workflows.md)
- [Security](docs/security.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Adding a CLI](docs/adding-a-cli.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## Neden

- **Tek ve tutarlı arayüz**: 13 ajan CLI'ı arasında ortak kullanım (`plan`, `edit`, `full`, `--continue`, `--verify`, `--check`, `--dry-run`).
- **Watchdog güvenliği**: kesin duvar saati zaman aşımları (`--max-sec`), sessizlik/takılma algılama (`--stall-sec`) ve Windows'ta (`taskkill /T /F`) ile POSIX'te (süreç grupları) tam süreç ağacı sonlandırma.
- **Windows uyumlu süreç başlatma**: `PATH` + `PATHEXT` çözümlemesi yapar, ~30k argv sınırından kaçınmak için stdin/dosya ile istem aktarımını tercih eder, `.exe` dosyalarını doğrudan başlatır ve `.cmd`/`.bat` sarmalayıcı argümanlarını güvenli biçimde çift kaçışlar.
- **Kompakt inceleme çıktısı**: git diff istatistiklerini (izlenmeyen dosyalar dahil) yazdırır, eklenen satırları ve yeni dosyaları değerleri ekrana basmadan olası gizli bilgi sızıntılarına karşı tarar ve `.agent-runs/` dizinini `.git/info/exclude` dosyasına otomatik ekler.
- **Sıfır npm bağımlılığı**: saf ESM, yalnızca Node >= 18 gerektirir.

## Skill'ler

| Skill | CLI | İstem aktarımı | Amaç |
| --- | --- | --- | --- |
| `cli-runner` | *(paylaşılan)* | — | Genel watchdog çalıştırıcısı, sızıntı tarayıcısı ve adaptör kayıt defteri |
| `codex-cli` | `codex` | stdin (`-`) | OpenAI Codex CLI (`codex exec` / `resume --last`) |
| `gemini-cli` | `gemini` | stdin | Google Gemini CLI (`--approval-mode`, `--resume latest`) |
| `agy-cli` | `agy` | argv (`-p`) | Google Antigravity CLI (`.exe`, `--mode`, `--continue`) |
| `qwen-cli` | `qwen` | stdin | Qwen Code CLI (`--approval-mode`, `--continue`) |
| `opencode-cli` | `opencode` | argv | OpenCode CLI (`opencode run --agent plan\|build`) |
| `aider-cli` | `aider` | file (`--message-file`) | Aider CLI (`--yes-always --no-auto-commits`, `--files`) |
| `cursor-cli` | `cursor-agent` / `agent` | argv | Cursor Agent CLI (`-p --output-format text`) |
| `claude-cli` | `claude` | stdin | Claude Code CLI (`claude -p --output-format text`, iç içe ortam değişkenlerini temizler) |
| `copilot-cli` | `copilot` | argv (`-p`) | GitHub Copilot CLI (`-p ... -s --no-color`, `--allow-tool=write` / `--allow-all`) |
| `amp-cli` | `amp` | stdin | Sourcegraph Amp CLI (`amp --no-color --no-ide -x`, `amp last`) |
| `crush-cli` | `crush` | stdin | Charm Crush CLI (`crush run --quiet`, `--normal` / `-y` / `-yy`) |
| `goose-cli` | `goose` | stdin (`-i -`) | Block/AAIF goose CLI (`goose run -i - -q --output-format text`, `--resume`) |
| `droid-cli` | `droid` | stdin | Factory Droid CLI (`droid exec --output-format text`, `--auto low` / `--skip-permissions-unsafe`) |

## Kurulum

Node.js >= 18 gerektirir. Ayrıntılı adımlar, CLI kurulumları ve sorun giderme için [Türkçe Kurulum Rehberi](docs/tr/kurulum.md) sayfasına bakın.

```bash
# Tüm skill'leri genel olarak ~/.claude/skills altına kurun
node install.mjs

# Geçerli projenin ./.claude/skills dizinine kurun
node install.mjs --project

# Yalnızca seçili CLI skill'lerini kurun (cli-runner her zaman dahil edilir)
node install.mjs --only codex,gemini

# Dosyaları değiştirmeden nelerin kurulacağını veya değiştirileceğini önizleyin
node install.mjs --dry-run

# Mevcut skill'leri listeleyin
node install.mjs --list
```

Mevcut skill klasörleri değiştirilmeden önce ekrana yazdırılır. Aynı CLI için halihazırda başka bir skill kullanıyorsanız `--only` ile seçerek kurulum yapın.

## Kullanım Örnekleri

Bir CLI'ın kurulu olup olmadığını ve `--version` yanıtı verip vermediğini kontrol edin:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli codex --check
```

Çözümlenen komutu çalıştırmadan önizleyin:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli gemini --mode plan --prompt "Review src/auth.js for edge cases" --dry-run
```

Otomatik doğrulama ile kapsamlı bir düzenleme görevini devredin:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex --mode edit --cwd . \
  --prompt-file /tmp/task.md \
  --verify "npm test"
```

Aynı oturumda takip düzeltme turu çalıştırın:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex --mode edit --continue --cwd . \
  --prompt "Fix the failing unit test reported above." \
  --verify "npm test"
```

Aider'a açıkça dosya listesi geçin:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli aider --mode edit --cwd . \
  --files "src/parser.js,test/parser.test.js" \
  --prompt "Handle empty input without throwing." \
  --verify "npm test"
```

## Mod Eşleştirmesi

| CLI | `plan` (salt okunur) | `edit` (düzenlemeleri otomatik onayla) | `full` (tümünü otomatik onayla) | `--continue` |
| --- | --- | --- | --- | --- |
| `codex` | `--sandbox read-only` | `--full-auto` | `--dangerously-bypass-approvals-and-sandbox` | `exec resume --last` |
| `gemini` | `--approval-mode plan` | `--approval-mode auto_edit` | `--approval-mode yolo` | `--resume latest` |
| `qwen` | `--approval-mode plan` | `--approval-mode auto-edit` | `--approval-mode yolo` | `--continue` |
| `agy` | `--mode plan` | `--mode accept-edits` | `--dangerously-skip-permissions` | `--continue` |
| `opencode` | `--agent plan` | `--agent build` | `--agent build` | `--continue` |
| `aider` | `--chat-mode ask` | varsayılan edit + `--yes-always --no-auto-commits` | `edit` ile aynı | `--restore-chat-history` |
| `cursor` | `--mode plan` | `--force` | `--force` | `--continue` |
| `claude` | `--permission-mode plan` | `--permission-mode acceptEdits` | `--dangerously-skip-permissions` | `--continue` |
| `copilot` | `--mode plan` | `--allow-tool=write` | `--allow-all` | `--continue` |
| `amp` | *(yalnızca istemle zorlanır)* | *(ayarlar)* | *(ayarlar)* | `amp last ... -x` |
| `crush` | `--normal` *(yalnızca istemle zorlanır)* | `-y` | `-yy` | `--continue` |
| `goose` | *(yalnızca istemle zorlanır)* | *(ayarlar)* | *(ayarlar)* | `--resume` |
| `droid` | *(varsayılan salt okunur)* | `--auto low` | `--skip-permissions-unsafe` | *(`--extra "-s <id>"`)* |

## Güvenlik Notları

- **Her diff'i inceleyin:** Commit atmadan veya düzenlemeleri kabul etmeden önce her çalıştırma sonrasında `changed=`, `git diff`, `leaks=` ve `verify=` çıktılarını kontrol edin.
- **İstemlerde gizli bilgi bulundurmayın:** Devredilen istemlere veya `--files` içine kesinlikle `.env` içeriklerini, API anahtarlarını, token'ları ya da özel anahtarları yapıştırmayın.
- **`--mode full` kullanımını sınırlayın:** `--mode full` (sandbox dışı / YOLO / skip-permissions) modunu yalnızca kullanıcı açıkça onayladığında kullanın.
- **Argv uzunluk koruması:** İstemleri yalnızca argv üzerinden kabul eden CLI'lar (`agy`, `opencode`, `cursor`, `copilot`) 28.000 karakterin üzerinde hızlıca hata verir; büyük belirtimleri bir repo dosyasına yazıp ona referans verin.
- **Sızıntı tarayıcısı:** Eklenen satırları ve izlenmeyen dosyaları özel anahtarlar ile AWS, GitHub, OpenAI, Anthropic, Google ve genel gizli bilgi atamaları açısından tarar; eşleşen gizli değerleri asla yazdırmadan `file:line(type)` biçiminde raporlar.

## Geliştirme ve Testler

```bash
node --test "skills/cli-runner/scripts/test/*.test.mjs"
```

## Lisans

[MIT](LICENSE) © 2026 aibycgt — ticari kullanım dahil her türlü kullanım serbesttir, izin gerekmez. Tek şart telif bildirimini korumak ve atıf vermektir ("aibycgt" adı ve bu repoya bağlantı).
