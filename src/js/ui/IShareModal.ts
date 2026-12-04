// what a modal shares: the scroll image and the link to the battle
export type ShareTarget = { png: Blob; url: string; title: string }

// the parts of `navigator` the modal uses; the share API is missing in some browsers
export type ShareNavigator = {
  clipboard: Pick<Clipboard, 'writeText'>
  canShare?: (data?: ShareData) => boolean
  share?: (data?: ShareData) => Promise<void>
}

export interface IShareModal {
  open(target: ShareTarget): void
}
