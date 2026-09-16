export interface OwnershipReader {
  findOwnerCompanyId(
    resourceId: string,
  ): Promise<string | null>;
}