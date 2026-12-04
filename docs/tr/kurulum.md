# Kurulum

Bu rehber, **Claude Code CLI Agent Skills** koleksiyonunun ve `cli-runner` çalıştırıcısının kurulumunu, hedef ajan CLI'larının hazırlanmasını ve kurulumun doğrulanmasını adım adım açıklar.

> Genel bakış için [README.tr.md](../../README.tr.md), İngilizce başlangıç rehberi için [getting-started.md](../getting-started.md) dosyasına bakabilirsiniz.

## Gereksinimler

- **Node.js >= 18**: Saf ESM kullanır, harici npm bağımlılığı yoktur.
- **Git** *(isteğe bağlı)*: `changed=` diff istatistiklerini, eklenen satır/izlenmeyen dosya sızıntı taramasını ve `.agent-runs/` dizininin `.git/info/exclude` dosyasına otomatik eklenmesini sağlar. Git olmayan dizinlerde de çalıştırmalar başarılı olur.
- **En az bir hedef ajan CLI'ı**: `PATH` üzerinde kurulu ve kimlik doğrulaması yapılmış olmalıdır.

## Hızlı kurulum

Depo kök dizininden `install.mjs` betiğini çalıştırın:

```bash
# Tüm skill'leri ~/.claude/skills altına kurar
node install.mjs
```

Yalnızca belirli CLI'ları kurmak isterseniz (örneğin `codex` ve `gemini`):

```bash
node install.mjs --only codex,gemini
```

## `install.mjs` seçenekleri

`install.mjs` aşağıdaki bayrakları destekler:

| Seçenek | Açıklama | Hedef dizin / Davranış |
| --- | --- | --- |
| *(seçeneksiz)* | Tüm skill'leri genel olarak kurar | `~/.claude/skills` |
| `--project` | Genel dizin yerine geçerli projeye kurar | `./.claude/skills` |
| `--only <a,b>` | Yalnızca belirtilen CLI skill'lerini kurar | `cli-runner` her zaman otomatik dahil edilir |
| `--list` | Mevcut tüm skill'leri ve açıklamalarını listeler, çıkarken dosya değiştirmez | — |
| `--dry-run` | Dosyaları değiştirmeden nelerin kurulacağını veya değiştirileceğini gösterir | `[dry-run]` önekiyle özet basar |
| `-h`, `--help` | Kullanım yardımını gösterir ve çıkar | — |

`--only` hakkında notlar:
- Virgülle ayrılmış kısa adlar (`codex,gemini`) veya tam klasör adları (`codex-cli,gemini-cli`) kabul edilir.
- `cli-runner` her zaman otomatik olarak eklenir.
- Aynı CLI için halihazırda başka bir skill kullanıyorsanız `--only` ile yalnızca istediklerinizi kurabilirsiniz.
- Bilinmeyen bir bayrak, bilinmeyen bir skill adı veya değeri eksik `--only` verildiğinde betik hata mesajı yazdırıp `2` çıkış koduyla sonlanır.
- Kurulum sırasında hedefte aynı isimde bir klasör varsa `Replacing: <yol>` yazdırılır, mevcut klasör silinir ve temiz biçimde yeniden kopyalanır; yoksa `Installing: <yol>` yazdırılır.

## CLI araçlarının kurulumu ve girişi

Yalnızca görev devretmeyi planladığınız CLI'ları kurun. Aşağıdaki komutlar ve ortam değişkenleri depo dokümantasyonundan alınmıştır; yerel kurulumunuzda `<cli> --help` ile doğrulayın.

| CLI | Kurulum | Kimlik Doğrulama / Ortam Değişkenleri |
| --- | --- | --- |
| `codex` | `npm i -g @openai/codex` | `codex login` (tarayıcı) veya `codex login --with-api-key`, ya da `OPENAI_API_KEY` (`codex login status` ile durum kontrolü) |
| `gemini` | `npm i -g @google/gemini-cli` | `GEMINI_API_KEY` (önerilen) / `GOOGLE_API_KEY` veya `gemini` etkileşimli giriş |
| `agy` | Google Antigravity CLI dokümantasyonuna göre | `agy login` / `agy` (etkileşimli Google oturumu) veya Antigravity CLI kurulumu (`agy usage` kota gösterir) |
| `qwen` | `npm i -g @qwen-code/qwen-code` | `qwen` etkileşimli giriş, veya `OPENAI_API_KEY` / `DASHSCOPE_API_KEY` |
| `opencode` | `npm i -g opencode-ai` (veya `brew install anomalyco/tap/opencode`) | `opencode auth login` veya sağlayıcı ortam değişkenleri (`opencode auth list` sağlayıcıları listeler) |
| `aider` | `pip install aider-install && aider-install` (veya `pipx install aider-chat`) | Sağlayıcı anahtarı, ör. `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `DEEPSEEK_API_KEY` (veya `.env` / `~/.aider.conf.yml`) |
| `cursor` | `curl https://cursor.com/install -fsS \| bash` (Windows için Cursor dokümantasyonuna bakın) | `cursor-agent login` (tarayıcı) veya `CURSOR_API_KEY` (`cursor-agent status` ile durum kontrolü) |
| `claude` | `npm i -g @anthropic-ai/claude-code` | `claude auth` / `claude` etkileşimli giriş / `claude setup-token` veya `ANTHROPIC_API_KEY` |
| `copilot` | `npm i -g @github/copilot` | `copilot login` (ortam değişkenleri için `copilot help environment`) |
| `amp` | `npm i -g @sourcegraph/amp` | `amp login` veya `AMP_API_KEY` |
| `crush` | `npm i -g @charmland/crush` | `crush login` veya sağlayıcı yapılandırması (`crush dirs`) |
| `goose` | Windows: `winget install AgenticAIFoundation.gooseCLI` (`Pressly.Goose` **DEĞİL**); macOS/Linux: `brew install block-goose-cli` veya `curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh \| CONFIGURE=false bash` | `goose configure` (`goose doctor` ile doğrulayın) |
| `droid` | macOS/Linux: `curl -fsSL https://app.factory.ai/cli \| sh`; Windows PowerShell: `irm https://app.factory.ai/cli/windows \| iex` | `FACTORY_API_KEY` veya `droid` etkileşimli giriş (`droid doctor` ile doğrulayın) |

Tüm CLI'ların ikili dosya adları, istem aktarım yöntemleri ve mod eşleştirmeleri için [cli-matrix.md](../cli-matrix.md) dosyasına bakın.

## Kurulumu doğrulama

### 1. `--check` ile CLI erişilebilirliğini doğrulama

Görev devretmeden önce `agent-run.mjs` betiğinin ikili dosyayı bulabildiğini ve `<bin> --version` komutunu çalıştırabildiğini doğrulayın (`--project` kurulumunda `~/.claude/skills` yerine `./.claude/skills` kullanın):

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli codex --check
```

Örnek çıktılar:

```text
CHECK cli=codex status=OK bin=/usr/local/bin/codex version=codex 0.x.y
CHECK cli=codex status=NOT_INSTALLED bins=codex
CHECK cli=codex status=ERROR bin=/usr/local/bin/codex exit=1 msg=...
```

`status=OK` için çıkış kodu `0`, diğer durumlarda `1` döner.

### 2. `--dry-run` ile komut önizleme

Komutu gerçekten çalıştırmadan çözümlenen çağrıyı görmek için:

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex --mode plan --cwd /path/to/project \
  --prompt "Summarize src/auth.js and list edge cases." \
  --dry-run
```

### 3. Runner birim testlerini çalıştırma

Depo kök dizininden `cli-runner` test paketini çalıştırarak runner kurulumunu doğrulayabilirsiniz:

```bash
node --test skills/cli-runner/scripts/test/
```

## Güncelleme ve kaldırma

- **Güncelleme / yeniden kurulum:** `node install.mjs` komutunu aynı bayraklarla (`--project`, `--only` vb.) tekrar çalıştırın. Mevcut skill klasörleri `Replacing: <yol>` mesajıyla bildirilir ve temiz bir şekilde değiştirilir.
- **Kaldırma:** Kurulan skill klasörlerini `~/.claude/skills/` dizininden (veya `--project` ile kurduysanız `./.claude/skills/` dizininden) silin.

## Sık sorunlar

- **`outcome=NOT_INSTALLED` / `status=NOT_INSTALLED`**: İkili dosya `PATH` üzerinde bulunamadı. Runner'ın yazdırdığı `install=` / `hint=` adımlarını kendi terminalinizde uygulayın, `PATH` ayarını kontrol edin veya `--bin /path/to/cli` geçip `--check` ile yeniden deneyin.
- **`outcome=AUTH_REQUIRED` veya `warn=auth_required`**: Kimlik bilgileri eksik veya süresi dolmuş. Etkileşimli girişler Claude'un kabuğu içinden çalıştırılamaz; `auth_step=` talimatlarını kendi terminalinizde tamamlayın ve API anahtarlarını sohbete yapıştırmayın.
- **`ERROR: Prompt is ... chars, exceeding the 28000-char argv safety limit`**: `argv` üzerinden istem alan CLI'larda (`agy`, `opencode`, `cursor`, `copilot`) 28.000 karakter sınırı aşıldı. İstemi kısaltın veya ayrıntıları repo içindeki bir dosyaya yazıp dosya yoluna referans verin.
- **Windows'ta `.cmd`/`.bat` yeni satır hatası veya yanlış ikili dosya**: Fallback `cmd.exe` sarmalayıcısı argüman içinde yeni satır kabul etmez (`stdin`/`file` adaptörü kullanın veya `--extra`/`--prompt` içindeki yeni satırları kaldırın). Yanlış ikili seçiliyorsa `--bin C:\path\to\cli.exe` (veya `.cmd`) geçin.
- **`outcome=STALLED` / `outcome=TIMEOUT`**: Varsayılan sessizlik süresi `--stall-sec` (`900`s) veya toplam süre `--max-sec` (`3600`s) aşıldı. Değerleri artırın veya `<out>/stderr.log` dosyasını inceleyin.

Tüm hata belirtileri ve çözümleri için [troubleshooting.md](../troubleshooting.md) dosyasına bakın.
