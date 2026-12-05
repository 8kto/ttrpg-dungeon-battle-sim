// the scroll as an image and as text
export type ScrollView = { png: Blob; text: string }

// what a modal shares: the scroll, drawn with or without the names of the characters, and the link to the battle
export type ShareTarget = { draw: (useNames: boolean) => Promise<ScrollView>; url: string; title: string }

// the parts of `navigator` the modal uses; the share API is missing in some browsers
export type ShareNavigator = {
  clipboard: Pick<Clipboard, 'writeText'>
  canShare?: (data?: ShareData) => boolean
  share?: (data?: ShareData) => Promise<void>
}

// what failed in the modal: the key of its message in the catalog
export enum ShareError {
  Copy = 'share.copyFailed',
  Render = 'share.renderFailed',
  Share = 'share.shareFailed',
}

export interface IShareModal {
  // draws the scroll without names, then opens the dialog; rejects when the scroll can't be drawn
  open(target: ShareTarget): Promise<void>
}
