// what a modal shares: the scroll as an image and as text, and the link to the battle
export type ShareTarget = { png: Blob; text: string; url: string; title: string }

// the parts of `navigator` the modal uses; the share API is missing in some browsers
export type ShareNavigator = {
  clipboard: Pick<Clipboard, 'writeText'>
  canShare?: (data?: ShareData) => boolean
  share?: (data?: ShareData) => Promise<void>
}

// what failed in the modal: the key of its message in the catalog
export enum ShareError {
  Copy = 'share.copyFailed',
  Share = 'share.shareFailed',
}

export interface IShareModal {
  open(target: ShareTarget): void
}
