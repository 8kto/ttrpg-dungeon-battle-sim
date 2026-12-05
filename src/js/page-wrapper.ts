import { MonsterNamesChunks, PlayerNamesChunks } from './config/names'
import type { MonsterTrait } from './consts'
import {
  HenchmanCharTemplate,
  MonsterCharTemplate,
  MonsterTemplates,
  PlayerCharTemplate,
  PlayerTemplates,
} from './consts'
import { ConfigParser } from './services/config/ConfigParser'
import { LogLevel } from './services/logger/ILogger'
import { Logger } from './services/logger/Logger'
import { messages } from './services/messages/MessageService'
import { NameProvider } from './services/NameProvider'
import { ShareLinkCodec } from './services/share/ShareLinkCodec'
import { getStrategy } from './services/strategies/getStrategy'
import { getCharacterValidator } from './services/validation/CharacterValidator'
import { SettingsValidator } from './services/validation/SettingsValidator'
import type { ScrollContext } from './simulation/IScrollSummaryBuilder'
import { ScrollSummaryBuilder } from './simulation/ScrollSummaryBuilder'
import { scrollText } from './simulation/scrollText'
import { SimulationRunner } from './simulation/SimulationRunner'
import type { BattleStats } from './simulation/stats'
import { SummaryFormatter } from './simulation/SummaryFormatter'
import type { BattleSimulationConfig } from './types'
import { AttackWizard } from './ui/AttackWizard'
import { CharTable } from './ui/CharTable'
import { DamageField } from './ui/DamageField'
import { EmojiTicker } from './ui/EmojiTicker'
import type { ScrollView } from './ui/IShareModal'
import { bindLogoSpin } from './ui/logo'
import { bindModal } from './ui/modal'
import { ScrollRenderer } from './ui/ScrollRenderer'
import { SettingsForm } from './ui/SettingsForm'
import { ShareModal } from './ui/ShareModal'
import { bindTabs } from './ui/tabs'
import { addTraitAttacks } from './utils/addTraitAttacks'
import { byId, onClick } from './utils/dom'
import { applyFeatureFlagClasses } from './utils/featureFlags'
import { errorMessage } from './utils/text'

document.addEventListener('DOMContentLoaded', (): void => {
  applyFeatureFlagClasses(window.location.search, document.body)
  byId('app-version').textContent = `v${import.meta.env.WMR_APP_VERSION}`

  const runSimBtn = byId<HTMLButtonElement>('run-sim')
  const stopSimBtn = byId<HTMLButtonElement>('stop-sim')
  const shareBtn = byId<HTMLButtonElement>('share-results')
  const progressBar = byId<HTMLProgressElement>('progress-bar')
  const logBackdrop = byId('tab-log')
  const configArea = byId<HTMLTextAreaElement>('config-area')

  const settings = new SettingsForm()
  const damageField = new DamageField(new AttackWizard(byId('attack-wizard')))
  const playersTable = new CharTable(byId('players-table'), damageField)
  const monstersTable = new CharTable(byId('monsters-table'), damageField)
  const playersNameProvider = new NameProvider(PlayerNamesChunks)
  const monsterNameProvider = new NameProvider(MonsterNamesChunks)

  const logger = new Logger('result-log')
  const logTabBtn = byId('tab-log-btn')
  // errors go to the log, which is shown even if the config tab is open
  const reportError = (message: string): void => {
    logTabBtn.click()
    logger.warn(message)
  }
  const runner = new SimulationRunner()
  const summaryFormatter = new SummaryFormatter()
  const settingsValidator = new SettingsValidator()
  const configParser = new ConfigParser()
  const runSimTicker = new EmojiTicker(runSimBtn)
  const scrollBuilder = new ScrollSummaryBuilder()
  const shareCodec = new ShareLinkCodec()
  const scrollRenderer = new ScrollRenderer()
  const shareModal = new ShareModal(byId('share-modal'), reportError)

  // the last simulation that has a verdict to share: its results, sides and config; null when there is none
  let lastResult: {
    config: BattleSimulationConfig
    context: ScrollContext
    stats: BattleStats
    verdict: string
  } | null = null
  const setLastResult = (result: typeof lastResult): void => {
    lastResult = result
    shareBtn.disabled = result === null
  }

  // initial setup
  playersTable.init(PlayerTemplates)
  monstersTable.init(MonsterTemplates)

  onClick(byId('add-player'), () =>
    playersTable.addRow({ ...PlayerCharTemplate, prefix: playersNameProvider.getName() }),
  )
  onClick(byId('add-henchman'), () =>
    playersTable.addRow({ ...HenchmanCharTemplate, prefix: playersNameProvider.getName('(H)') }),
  )
  onClick(byId('clear-players'), () => playersTable.init(PlayerTemplates))
  const readMonsterTraits = (): MonsterTrait[] =>
    Array.from(document.querySelectorAll<HTMLInputElement>('.monster-trait:checked')).map(
      (cb) => cb.dataset.trait as MonsterTrait,
    )

  onClick(byId('add-monster'), () => {
    const traits = readMonsterTraits()

    monstersTable.addRow({
      ...MonsterCharTemplate,
      damage: addTraitAttacks(traits, traits.length ? '' : 'd6<Claws>'),
      prefix: monsterNameProvider.getName('(M)'),
    })
  })
  onClick(byId('clear-monsters'), () => monstersTable.init(MonsterTemplates))

  onClick(byId('clear-log'), () => {
    logger.clear()
    setLastResult(null)
    progressBar.value = 0
    // the pulse froze on some frame when the last simulation ended: rewind it, to show the backdrop as on page load
    logBackdrop.getAnimations({ subtree: true }).forEach((animation) => (animation.currentTime = 0))
    logBackdrop.classList.add('log-backdrop--visible')
  })

  bindTabs([
    { button: logTabBtn, panel: byId('tab-log') },
    { button: byId('tab-config-btn'), panel: byId('tab-config') },
  ])

  bindModal(byId('damage-help'), document.querySelectorAll<HTMLElement>('.damage-help-btn, [data-open-damage-help]'))
  bindModal(byId('app-help'), document.querySelectorAll<HTMLElement>('[data-open-app-help]'))
  // opened by the wizard buttons of every character, through DamageField
  bindModal(byId('attack-wizard'), [])
  bindLogoSpin(document.querySelector<HTMLElement>('.logo-img')!)

  const readConfig = (): BattleSimulationConfig => ({
    ...settings.toConfig(),
    monsters: monstersTable.read(),
    players: playersTable.read(),
  })

  // Import/Export
  onClick(byId('export-config'), () => {
    configArea.value = JSON.stringify(readConfig(), null, 2)
  })

  onClick(byId('import-config'), () => {
    const result = configParser.parse(configArea.value)
    if (!result.ok) {
      reportError(messages.t('config.importFailed', { errors: result.errors.join('\n') }))

      return
    }

    settings.applyConfig(result.config)
    playersTable.load(result.config.players)
    monstersTable.load(result.config.monsters)
  })

  const startProgressDisplay = (logsEnabled: boolean): void => {
    document.body.style.cursor = 'wait'
    progressBar.value = 0
    logBackdrop.classList.add('log-backdrop--visible', 'log-backdrop--pulsing')

    if (!logsEnabled) {
      logger.getContainer().classList.add('bg-muted')
    }
  }

  const stopProgressDisplay = (): void => {
    logger.getContainer().classList.remove('bg-muted')
    logBackdrop.classList.remove('log-backdrop--visible', 'log-backdrop--pulsing')
    document.body.style.cursor = 'default'
  }

  const validateInput = (): string[] => {
    const current = settings.read()
    const validator = getCharacterValidator(getStrategy(current.strategy, current.rounding))

    return [
      ...settingsValidator.validate(current),
      ...validator.validate(playersTable.read(), messages.t('sides.players')),
      ...validator.validate(monstersTable.read(), messages.t('sides.monsters')),
    ]
  }

  const lockUiForSimulation = (): void => {
    runSimBtn.setAttribute('disabled', 'disabled')
    stopSimBtn.removeAttribute('disabled')
    runSimTicker.start()
  }
  const releaseUiAfterSimulation = (): void => {
    runSimTicker.stop()
    runSimBtn.removeAttribute('disabled')
    stopSimBtn.setAttribute('disabled', 'disabled')
  }

  const runSimulation = async (): Promise<void> => {
    logger.clear()
    setLastResult(null)

    const errors = validateInput()
    if (errors.length > 0) {
      logger.warn(messages.t('simulation.invalidInput'))
      errors.forEach((error) => logger.warn(messages.t('simulation.invalidInputItem', { error })))

      return
    }

    // the configuration is read once and sent to the worker as plain data
    const request = { monsters: monstersTable.read(), players: playersTable.read(), settings: settings.read() }
    // the shared link and the summaries describe the battle as it ran, even if the form changes meanwhile
    const config = readConfig()
    const { strategyLabel } = settings
    const runs = request.settings.battleCount

    startProgressDisplay(request.settings.logsEnabled)
    lockUiForSimulation()

    try {
      logger.warn(messages.t('simulation.starting'))
      const startTime = performance.now()
      const { aborted, stats } = await runner.run(request, (current, lines) => {
        logger.write(lines)
        progressBar.value = (current.completed / runs) * 100
      })

      if (aborted) {
        logger.warn(messages.t('simulation.aborted'))
      }
      logger.lineBreak(LogLevel.NO_SKIP)
      summaryFormatter
        .format(stats, {
          elapsedMs: performance.now() - startTime,
          playersCount: request.players.length,
          runs,
          strategyLabel,
        })
        .forEach((line) => logger.warn(line))

      // a stopped run is not shared: its verdict rests on fewer battles than were asked for
      const context = { monsters: request.monsters, players: request.players }
      const summary = aborted ? null : scrollBuilder.build(stats, context)
      setLastResult(summary === null ? null : { config, context, stats, verdict: summary.verdict })
    } catch (err) {
      console.error(err)
      logger.warn(messages.t('simulation.failed', { error: errorMessage(err) }))
    } finally {
      stopProgressDisplay()
      releaseUiAfterSimulation()
    }
  }

  onClick(runSimBtn, () => void runSimulation())

  // stops the worker immediately; the run handler then reports stats of the finished battles
  onClick(byId('stop-sim'), () => runner.stop())

  onClick(shareBtn, async (): Promise<void> => {
    if (lastResult === null) {
      return
    }
    const { config, context, stats, verdict } = lastResult
    // the scroll of a result with a verdict, with or without the names of the characters
    const draw = async (useNames: boolean): Promise<ScrollView> => {
      const summary = scrollBuilder.build(stats, context, useNames)!

      return { png: await scrollRenderer.render(summary), text: scrollText(summary) }
    }
    // a second click while the first one draws would open the dialog twice
    shareBtn.disabled = true
    document.body.style.cursor = 'wait'
    try {
      const { origin, pathname, search } = window.location
      const hash = await shareCodec.encode(config)
      await shareModal.open({
        draw,
        title: messages.t('share.title', { verdict }),
        url: origin + pathname + search + hash,
      })
    } catch (err) {
      console.error(err)
      reportError(messages.t('share.renderFailed', { error: errorMessage(err) }))
    } finally {
      document.body.style.cursor = 'default'
      shareBtn.disabled = lastResult === null
    }
  })

  // a shared link: load its battle and run it, so the chances show up at once
  const openSharedBattle = async (): Promise<void> => {
    const result = await shareCodec.decode(window.location.hash)
    if (result === null) {
      return
    }
    // a reload keeps the user's edits instead of the shared battle, and doesn't repeat an error
    history.replaceState(null, '', window.location.pathname + window.location.search)
    if (!result.ok) {
      reportError(messages.t('share.linkFailed', { errors: result.errors.join('\n') }))

      return
    }

    settings.applyConfig(result.config)
    playersTable.load(result.config.players)
    monstersTable.load(result.config.monsters)
    // a link opened during a simulation only loads the battle: Run is busy
    if (!runSimBtn.disabled) {
      await runSimulation()
    }
  }
  void openSharedBattle()
  // a link pasted into the address bar of an open tab changes only the hash
  window.addEventListener('hashchange', () => void openSharedBattle())
})
