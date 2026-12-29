export interface IConfirmModal {
  // shows the question; true when the user accepts, false when they cancel or close the dialog.
  // A new question drops the one still open: it resolves to false
  confirm(message: string): Promise<boolean>
}
