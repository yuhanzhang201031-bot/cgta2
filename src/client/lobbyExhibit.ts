/** Six unarmed, fictional visual profiles. This helper has no room/transport API. */
export const lobbyExhibitIds=['kestrel','ternjet','heron','manta','horizon','swan'] as const;
type ExhibitId=(typeof lobbyExhibitIds)[number];
interface ExhibitPreview {
  auto:boolean;
  resetView():void;
  show(id:string):void;
}
export function bindLobbyExhibit(
  details:HTMLDetailsElement, select:HTMLSelectElement, preview:ExhibitPreview,
  setRect:(rect:HTMLElement|null)=>void, reducedMotion:()=>boolean,
){
  const rect=details.querySelector<HTMLElement>('.preview');
  const show=()=>{
    const id=select.value as ExhibitId;
    if(details.open&&lobbyExhibitIds.includes(id))preview.show(id);
  };
  details.addEventListener('toggle',()=>{
    setRect(details.open?rect:null);
    if(details.open){
      preview.resetView();preview.auto=!reducedMotion();show();
    }
  });
  select.addEventListener('change',show);
}
