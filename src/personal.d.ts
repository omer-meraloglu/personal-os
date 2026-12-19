interface PersonalBridge {
  libraryRead(space: string): Promise<import("./intelligence/data").Entry[]>;
  libraryWrite(
    space: string,
    rows: import("./intelligence/data").Entry[],
    remove?: string[],
  ): Promise<void>;
  pickDocuments(
    folder: boolean,
  ): Promise<{ name: string; text: string; error?: string }[]>;
}
