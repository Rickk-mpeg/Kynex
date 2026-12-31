# Catálogo offline da Strength

> Na [PWA 0.4](PWA_0.4.md), o catálogo licenciado existente é reutilizado. Esta entrega não amplia o catálogo nem autoriza novas mídias. A ampliação exige verificação de licença e correspondência com o exercício. A 0.6A acrescenta 10 entradas de texto original e reaproveita mapa anatômico interno, sem acrescentar arquivos de terceiros.

Cada par abaixo tem autoria de Everkinetic e licença [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). A API [wger](https://wger.de/api/v2/exerciseinfo/?limit=100) identifica cada imagem com license 1 e license_author Everkinetic. Os quadros foram reduzidos, centralizados e reunidos em GIFs de dois quadros pela KYNEX, sob a mesma licença. O aplicativo inclui os arquivos no bundle em media.json. A reprodução é opcional.

| ID wger | Fontes originais |
|---|---|
| 135 | [Imagem 1](https://wger.de/media/exercise-images/98/Butterfly-machine-2.png) · [Imagem 2](https://wger.de/media/exercise-images/98/Butterfly-machine-1.png) |
| 171 | [Imagem 1](https://wger.de/media/exercise-images/56/Decline-crunch-1.png) · [Imagem 2](https://wger.de/media/exercise-images/56/Decline-crunch-2.png) |
| 197 | [Imagem 1](https://wger.de/media/exercise-images/83/Bench-dips-1.png) · [Imagem 2](https://wger.de/media/exercise-images/83/Bench-dips-2.png) |
| 257 | [Imagem 1](https://wger.de/media/exercise-images/191/Front-squat-1-857x1024.png) · [Imagem 2](https://wger.de/media/exercise-images/191/Front-squat-2-857x1024.png) |
| 272 | [Imagem 1](https://wger.de/media/exercise-images/86/Bicep-hammer-curl-1.png) · [Imagem 2](https://wger.de/media/exercise-images/86/Bicep-hammer-curl-2.png) |
| 348 | [Imagem 1](https://wger.de/media/exercise-images/148/lateral-dumbbell-raises-large-2.png) · [Imagem 2](https://wger.de/media/exercise-images/148/lateral-dumbbell-raises-large-1.png) |
| 73 | [Imagem 1](https://wger.de/media/exercise-images/192/Bench-press-1.png) · [Imagem 2](https://wger.de/media/exercise-images/192/Bench-press-2.png) |
| 75 | [Imagem 1](https://wger.de/media/exercise-images/97/Dumbbell-bench-press-1.png) · [Imagem 2](https://wger.de/media/exercise-images/97/Dumbbell-bench-press-2.png) |
| 76 | [Imagem 1](https://wger.de/media/exercise-images/88/Narrow-grip-bench-press-1.png) · [Imagem 2](https://wger.de/media/exercise-images/88/Narrow-grip-bench-press-2.png) |
| 83 | [Imagem 1](https://wger.de/media/exercise-images/109/Barbell-rear-delt-row-1.png) · [Imagem 2](https://wger.de/media/exercise-images/109/Barbell-rear-delt-row-2.png) |
| 84 | [Imagem 1](https://wger.de/media/exercise-images/110/Reverse-grip-bent-over-rows-1.png) · [Imagem 2](https://wger.de/media/exercise-images/110/Reverse-grip-bent-over-rows-2.png) |
| 91 | [Imagem 1](https://wger.de/media/exercise-images/74/Bicep-curls-1.png) · [Imagem 2](https://wger.de/media/exercise-images/74/Bicep-curls-2.png) |
| 92 | [Imagem 1](https://wger.de/media/exercise-images/81/Biceps-curl-1.png) · [Imagem 2](https://wger.de/media/exercise-images/81/Biceps-curl-2.png) |
| 95 | [Imagem 1](https://wger.de/media/exercise-images/129/Standing-biceps-curl-1.png) · [Imagem 2](https://wger.de/media/exercise-images/129/Standing-biceps-curl-2.png) |

Os demais IDs em catalog.ts correspondem ao [Free Exercise DB](https://github.com/yuhonas/free-exercise-db/blob/main/dist/exercises.json), sob [Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE). Usamos os identificadores, nomes e classificações factuais para criar entradas em português. As descrições são textos próprios. Nenhuma foto de procedência incerta foi importada.

## Complemento 0.6A

Os 53 IDs do catálogo incluem 14 demonstrações GIF já atribuídas acima e 39 mapas de referência da região principal quando visualizados. Os mapas são o componente vetorial original do KYNEX, com código versionado em `apps/mobile/src/journey/Figure.tsx`. As dez entradas originais de 0.6A são `floor_calf_raise`, `side_plank`, `forearm_plank`, `side_lying_abduction`, `side_lying_adduction`, `dumbbell_shrug`, `dumbbell_wrist_curl`, `bird_dog`, `band_pull_apart` e `wall_push_up`. Os textos dessas entradas são próprios e não há novos arquivos de mídia a atribuir. Mapas não demonstram movimentos e não substituem a futura licença de novos GIFs.
