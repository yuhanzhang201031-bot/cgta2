import type {BufferGeometry, LOD, Mesh, MeshStandardMaterial} from 'three';
export type F31Id = 'f31-hayrick' | 'f31-milk' | 'f31-estate' | 'f31-bakery' |
    'f31-crawler' | 'f31-tipper' | 'f31-wire' | 'f31-trestle';
export type Level = 0 | 1 | 2;
export type Entry = Readonly<{
    id: F31Id;
    no: string;
    name: string;
    type: string;
    en: string;
    category: string;
    detail: string;
}>;
export const catalogue: readonly Entry[];
export function makeGeometry(id: F31Id, level?: Level): BufferGeometry;
export function makeVehicle(id: F31Id, level?: Level): Mesh<BufferGeometry, MeshStandardMaterial>;
export function makeVehicleLOD(id: F31Id): LOD;
export function disposeVehicle(root: ReturnType<typeof makeVehicle> | LOD): void;
