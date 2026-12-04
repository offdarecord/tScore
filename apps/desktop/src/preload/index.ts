import { contextBridge, ipcRenderer } from 'electron';
import { IPC, type TscoreApi, type UpdateStatus } from '../shared/ipc';

const call =
  <A extends unknown[], R>(channel: string) =>
  (...args: A) =>
    ipcRenderer.invoke(channel, ...args) as Promise<R>;

const api: TscoreApi = {
  getAppInfo: call(IPC.appInfo),
  welcomeState: call(IPC.welcomeState),
  closeWelcome: call(IPC.closeWelcome),
  stopTestTrialReminder: call(IPC.stopTestTrialReminder),
  showLogFolder: call(IPC.showLogFolder),
  listSeries: call(IPC.listSeries),
  newSeries: call(IPC.newSeries),
  seriesView: call(IPC.seriesView),
  updateSeries: call(IPC.updateSeries),
  addSeriesRoundFile: call(IPC.addSeriesRoundFile),
  deleteSeries: call(IPC.deleteSeries),
  exportSeries: call(IPC.exportSeries),
  emailSuggestion: call(IPC.emailSuggestion),
  copySuggestion: call(IPC.copySuggestion),
  saveSuggestion: call(IPC.saveSuggestion),
  cardProfiles: call(IPC.cardProfiles),
  cardProfileImage: call(IPC.cardProfileImage),
  importCardProfile: call(IPC.importCardProfile),
  saveTaughtCard: call(IPC.saveTaughtCard),
  cardTypeRead: call(IPC.cardTypeRead),
  trustCardType: call(IPC.trustCardType),
  notNowTrust: call(IPC.notNowTrust),
  saveCardShare: call(IPC.saveCardShare),
  emailCardShare: call(IPC.emailCardShare),
  showCardShareFile: call(IPC.showCardShareFile),
  copyContactEmail: call(IPC.copyContactEmail),
  keepSetupPhoto: call(IPC.keepSetupPhoto),
  saveSetupPhoto: call(IPC.saveSetupPhoto),
  saveProblemReport: call(IPC.saveProblemReport),
  recentEvents: call(IPC.recentEvents),
  createEvent: call(IPC.createEvent),
  openEventFile: call(IPC.openEventFile),
  openRecentEvent: call(IPC.openRecentEvent),
  forgetEvent: call(IPC.forgetEvent),
  moveOffer: call(IPC.moveOffer),
  moveEvents: call(IPC.moveEvents),
  moveNotNow: call(IPC.moveNotNow),
  manageEvents: call(IPC.manageEvents),
  removeCardScans: call(IPC.removeCardScans),
  deleteEvents: call(IPC.deleteEvents),
  saveEventCopy: call(IPC.saveEventCopy),
  showEventFolder: call(IPC.showEventFolder),
  keepEvent: call(IPC.keepEvent),
  remindTidyLater: call(IPC.remindTidyLater),
  currentEvent: call(IPC.currentEvent),
  updateSetup: call(IPC.updateSetup),
  closeEvent: call(IPC.closeEvent),
  riders: call(IPC.riders),
  updateRider: call(IPC.updateRider),
  addLateEntry: call(IPC.addLateEntry),
  chooseEntryList: call(IPC.chooseEntryList),
  saveSampleRiderList: call(IPC.saveSampleRiderList),
  importRiders: call(IPC.importRiders),
  cardDesk: call(IPC.cardDesk),
  saveCard: call(IPC.saveCard),
  saveScan: call(IPC.saveScan),
  keepUnreadCard: call(IPC.keepUnreadCard),
  reviewQueue: call(IPC.reviewQueue),
  cardImage: call(IPC.cardImage),
  decideScores: call(IPC.decideScores),
  addPenalty: call(IPC.addPenalty),
  removePenalty: call(IPC.removePenalty),
  results: call(IPC.results),
  checkTestTrial: call(IPC.checkTestTrial),
  exportResults: call(IPC.exportResults),
  openExport: call(IPC.openExport),
  backupStatus: call(IPC.backupStatus),
  openBackupFolder: call(IPC.openBackupFolder),
  backupNow: call(IPC.backupNow),
  chooseBackupPlace: call(IPC.chooseBackupPlace),
  clearBackupPlace: call(IPC.clearBackupPlace),
  setBackupPhotos: call(IPC.setBackupPhotos),
  restoreFromBackup: call(IPC.restoreFromBackup),
  saveForMove: call(IPC.saveForMove),
  preEventCheck: call(IPC.preEventCheck),
  markFinal: call(IPC.markFinal),
  reopenResults: call(IPC.reopenResults),
  setupChanges: call(IPC.setupChanges),
  setClassNote: call(IPC.setClassNote),
  setCalledEarly: call(IPC.setCalledEarly),
  liveScores: call(IPC.liveScores),
  logos: call(IPC.logos),
  chooseLogo: call(IPC.chooseLogo),
  removeLogo: call(IPC.removeLogo),
  showLiveScores: call(IPC.showLiveScores),
  closeLiveScores: call(IPC.closeLiveScores),
  liveWindowState: call(IPC.liveWindowState),
  toggleLiveFullScreen: call(IPC.toggleLiveFullScreen),
  labels: call(IPC.labels),
  saveLabels: call(IPC.saveLabels),
  saveLabelTestPage: call(IPC.saveLabelTestPage),
  setLabelOffset: call(IPC.setLabelOffset),
  course: call(IPC.course),
  updateStatus: call(IPC.updateStatus),
  checkForUpdates: call(IPC.checkForUpdates),
  onUpdateStatus: (listener) => {
    const relay = (_e: Electron.IpcRendererEvent, status: UpdateStatus) => listener(status);
    ipcRenderer.on(IPC.updateStatusChanged, relay);
    return () => void ipcRenderer.removeListener(IPC.updateStatusChanged, relay);
  },
  setUnsaved: call(IPC.setUnsaved),
  closeWindow: call(IPC.closeWindow),
  onCloseRequested: (listener) => {
    const relay = () => listener();
    ipcRenderer.on(IPC.closeRequested, relay);
    return () => void ipcRenderer.removeListener(IPC.closeRequested, relay);
  },
  onReviewCount: (listener) => {
    const relay = (_e: Electron.IpcRendererEvent, count: number) => listener(count);
    ipcRenderer.on(IPC.reviewCountChanged, relay);
    return () => void ipcRenderer.removeListener(IPC.reviewCountChanged, relay);
  },
};

contextBridge.exposeInMainWorld('tscore', api);
