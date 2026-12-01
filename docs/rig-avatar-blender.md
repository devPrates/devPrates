# Montar o esqueleto do avatar no Blender (gratuito)

Objetivo: transformar o `Prates.glb` (uma "estátua") num modelo com **esqueleto**. Assim o código consegue mexer o braço para dar o "oi" e virar a cabeça na direção do mouse.

No fim você entrega um arquivo `public/3D/Prates-rig.glb`. Leva de 40 a 60 minutos na primeira vez.

> **Use o arquivo `public/3D/Prates-para-blender.glb`, não o `Prates.glb`.**
> O original usa uma compressão (meshopt) que o Blender não abre e tem cerca de 1 milhão de vértices, o que trava o cálculo automático dos pesos.
> A versão "para-blender" está descomprimida e reduzida para cerca de 92 mil vértices, com as mesmas texturas.

---

## Antes de começar

- Baixe o Blender em **https://www.blender.org/download/** e instale a versão estável mais recente. Este guia vale para a 4.x e a 5.x.
- **Teclado sem teclado numérico?** Vá em *Edit → Preferences → Input* e marque **Emulate Numpad**. Aí os números de cima do teclado funcionam como numpad. Outra opção é clicar nos eixos coloridos (gizmo) no canto superior direito da tela 3D.
- Atalhos usados neste guia:

| Tecla | Faz |
|---|---|
| `1` / `3` / `7` (numpad) | Vista de frente / lado / topo |
| `Tab` | Alterna entre Object Mode e Edit Mode |
| `Ctrl+Tab` | Pose Mode (com o esqueleto selecionado) |
| `G`, `R`, `S` | Mover, girar, escalar. Depois aperte `X`, `Y` ou `Z` para travar no eixo |
| `Alt+Z` | Raio-X: ver através do modelo |
| `Numpad .` | Centraliza a câmera no que está selecionado |
| `Ctrl+Z` | Desfazer |

---

## 1. Abrir e limpar a cena

1. Abra o Blender e escolha **General**.
2. Passe o mouse na área 3D, aperte `A` (seleciona tudo) e depois `X` → **Delete**. Isso apaga o cubo, a câmera e a luz que vêm por padrão.

## 2. Importar o avatar

1. Vá em **File → Import → glTF 2.0 (.glb/.gltf)**.
2. Escolha `public/3D/Prates-para-blender.glb` e clique em **Import glTF 2.0**.
3. Se o modelo não aparecer na tela, selecione ele na lista do canto superior direito (*Outliner*) e aperte `Numpad .`.
4. Para ver as texturas, aperte `Z` com o mouse na área 3D e escolha **Material Preview**.

## 3. Deixar o avatar de frente e em pé no chão

O modelo vem **de lado**. Vamos girar até ele olhar para a frente.

1. Clique no avatar para selecionar.
2. Aperte `Numpad 1` (vista de frente). O rosto deve aparecer olhando para você.
3. Se ele estiver de lado, digite `R`, depois `Z`, depois `90` e aperte `Enter`.
   - Se ficou de costas, faça de novo com `180`.
   - Se ficou do outro lado, use `-90`.
4. Aperte `Numpad 3` (vista de lado) e confira se ele está em pé, sem tombar.
5. Os pés precisam ficar em cima da linha do chão (a grade vermelha e verde):
   1. Aperte `G`, depois `Z`, e mova com o mouse até a sola encostar na linha.
   2. Clique para confirmar.
6. Com o avatar ainda selecionado, aperte `Ctrl+A` e escolha **All Transforms**. Isso "grava" a rotação e a posição.
   - **Não pule este passo.** Sem ele, o esqueleto entorta depois.

## 4. Ligar o Rigify (vem com o Blender)

1. Vá em **Edit → Preferences → Add-ons**.
2. Pesquise **Rigify** e marque a caixa.
3. Feche as preferências.

## 5. Colocar o esqueleto pronto

1. Aperte `Shift+C`. Isso leva o cursor 3D para o centro, aos pés do avatar.
2. Aperte `Shift+A` e escolha **Armature → Basic → Basic Human (Meta-Rig)**.
   - Use o **Basic Human**, não o Human completo: ele não tem dedos nem rosto e é mais fácil de ajustar.
3. Para ver os ossos por cima do corpo:
   1. Com o esqueleto selecionado, abra o painel da direita, aba **Object** (ícone de quadrado laranja).
   2. Em **Viewport Display**, marque **In Front**.
4. O esqueleto vem com cerca de 2 m e o avatar tem 1 m. Aperte `S` e diminua até a cabeça do esqueleto chegar perto do topo da cabeça do avatar. Clique para confirmar.
5. Aperte `Ctrl+A` → **All Transforms** de novo, agora no esqueleto.

> **Não clique em "Generate Rig".** Vamos usar esse esqueleto simples direto. Ele exporta limpo para o site, e o rig gerado cria dezenas de ossos de controle que atrapalham.

## 6. Encaixar os ossos no corpo

É o passo que mais exige paciência. Só as **juntas** precisam ficar no lugar certo.

1. Com o esqueleto selecionado, aperte `Tab` para entrar no **Edit Mode**.
2. Ligue o **espelhamento X**: no canto superior direito da área 3D, ao lado do ícone de borboleta, ative o **X**.
   - Ou use o menu *Armature → Options → X-Axis Mirror*.
   - Assim, o que você ajustar no braço esquerdo vale também para o direito.
3. Aperte `Alt+Z` para ver através do corpo.
4. Na vista de frente (`Numpad 1`), clique na **bolinha** da ponta de cada osso, aperte `G` e arraste para a junta certa:

| Osso (nome no Blender) | Onde a bolinha deve ficar |
|---|---|
| `spine` (começo) | quadril, um pouco abaixo do umbigo |
| `spine.003` (fim) | base do pescoço |
| `spine.004` / `spine.005` | pescoço |
| `spine.006` (fim) | topo da cabeça |
| `shoulder.L` | da base do pescoço até o ombro |
| `upper_arm.L` (fim) | **cotovelo** |
| `forearm.L` (fim) | **pulso** |
| `hand.L` (fim) | meio da mão |
| `thigh.L` (fim) | **joelho** |
| `shin.L` (fim) | **tornozelo** |
| `foot.L` / `toe.L` | peito do pé e ponta do pé |

5. Vá para a vista de lado (`Numpad 3`) e confira:
   - os ossos precisam ficar **dentro** do corpo, no meio da espessura do braço e da perna, não na pele;
   - deixe o **cotovelo um pouco para trás** e o **joelho um pouco para a frente**. Essa leve dobra diz para o Blender para que lado cada junta dobra.
6. Se sobrar algum osso solto que não corresponde a nada (por exemplo `heel.02`), pode deixar. Ele não atrapalha.
7. Aperte `Tab` para voltar ao Object Mode.

## 7. Ligar a pele aos ossos (pesos automáticos)

1. Clique no **avatar**.
2. Segure `Shift` e clique no **esqueleto**. A ordem importa: o esqueleto precisa ser o último, aquele com o contorno mais claro.
3. Aperte `Ctrl+P` e escolha **With Automatic Weights**.
4. Espere: pode levar de 10 segundos a alguns minutos.

**Se aparecer "Bone Heat Weighting: failed to find solution for one or more bones":**
1. Selecione só o avatar e aperte `Tab` (Edit Mode).
2. Aperte `A` para selecionar tudo.
3. Aperte `M` e escolha **By Distance**. Isso junta os vértices duplicados.
4. Aperte `Tab` para sair e repita os passos 1 a 3 desta seção.
5. Se ainda falhar:
   1. Selecione o avatar e o esqueleto, aperte `S` e digite `10`, `Enter`.
   2. Aperte `Ctrl+A` → **All Transforms**.
   3. Repita os passos 1 a 3 desta seção.
   4. No fim, escale de volta com `S`, `0.1`, `Enter` e aplique de novo.

## 8. Testar o esqueleto

1. Clique no esqueleto e aperte `Ctrl+Tab` (**Pose Mode**).
2. Clique no osso do braço (`upper_arm.R` ou `upper_arm.L`), aperte `R` e mexa o mouse. O braço do avatar deve acompanhar.
3. Teste também o antebraço, a cabeça (`spine.006`) e uma perna.
4. Para voltar à pose original: `A` (todos os ossos), depois `Alt+R` e `Alt+G`.

**Se um pedaço do corpo ficar para trás ou esticar errado:**
1. Saia do Pose Mode com `Ctrl+Tab`.
2. Clique no avatar e mude o modo, no menu do canto superior esquerdo, para **Weight Paint**.
3. No painel da direita, aba **Data** (triângulo verde), em **Vertex Groups**, escolha o osso que devia mexer aquele pedaço.
4. Pinte a região. Vermelho quer dizer "segue 100% este osso" e azul "não segue".
5. Use a pintura com moderação. Na maioria das vezes, um pouco no ombro e na axila resolve.

## 9. (Opcional) Animar o "oi" no próprio Blender

**Não é obrigatório:** se o arquivo tiver só o esqueleto, o código faz o aceno girando os ossos com GSAP. Faça este passo só se quiser um aceno com a sua cara.

1. Troque o espaço de trabalho para **Animation** (abas no topo).
2. Selecione o esqueleto e aperte `Ctrl+Tab` (Pose Mode).
3. **Quadro 1:** selecione `upper_arm.R`, `forearm.R` e `hand.R`, aperte `I` e escolha **Rotation**.
4. **Quadro 15:** gire o braço para cima, com a mão na altura da cabeça, e aperte `I` → **Rotation**.
5. **Quadros 22, 29, 36 e 43:** gire só o `forearm.R` para um lado e para o outro, alternando, com `I` a cada quadro.
6. **Quadro 60:** volte à pose inicial (`Alt+R`) e aperte `I`.
7. No **Action Editor**, na parte de baixo, troque a visão de *Dope Sheet* para *Action Editor*. Dê o nome **Wave** à ação e clique no ícone de escudo (*Fake User*) para ela não sumir.
8. Para voltar à pose parada, vá ao quadro 1.

## 10. Exportar para o site

1. Volte ao **Object Mode** (`Ctrl+Tab` se estiver em pose).
2. Selecione o avatar e, com `Shift`, o esqueleto.
3. Vá em **File → Export → glTF 2.0 (.glb/.gltf)** e confira as opções:
   - **Format:** glTF Binary (.glb)
   - **Include → Limit to:** marque **Selected Objects**
   - **Data → Mesh:** marque **Apply Modifiers**
   - **Data → Armature:** deixe ligado
   - **Data → Skinning:** deixe ligado
   - **Animation:** ligado se você fez o passo 9; pode deixar ligado de qualquer forma
   - **Data → Compression:** **desligado**. Eu comprimo depois.
4. Salve como **`public/3D/Prates-rig.glb`**.
5. Salve também o projeto do Blender com `Ctrl+S`. Guarde o `.blend` **fora** da pasta `public`, por exemplo em `Desktop/Prates/3D/`, para poder ajustar depois sem refazer tudo.

## 11. Me avisar

Quando o `Prates-rig.glb` estiver em `public/3D/`, é só me falar. Eu:
1. confiro se o esqueleto e os pesos vieram (e a animação `Wave`, se você fez);
2. comprimo o arquivo para ficar leve no site, entre 2 e 4 MB;
3. coloco na hero com o "oi" em GSAP e a cabeça seguindo o mouse.

---

## Problemas comuns

| Problema | Solução |
|---|---|
| "Extension EXT_meshopt_compression is not available" ao importar | Você abriu o `Prates.glb`. Use o `Prates-para-blender.glb`. |
| Avatar cinza, sem cor | Aperte `Z` → **Material Preview**. |
| Não acho o modelo na tela | Clique nele no *Outliner* (canto superior direito) e aperte `Numpad .`. |
| Esqueleto some atrás do corpo | Aba **Object** do esqueleto → *Viewport Display* → **In Front**. |
| O braço gira torcido, como uma toalha | Em Edit Mode do esqueleto: `A`, depois `Shift+N` → **Recalculate Roll → Global +Z**. Depois refaça o passo 7. |
| Mexeu o braço e a camiseta inteira foi junto | Pesos espalhados: ajuste no Weight Paint (passo 8) ou refaça o encaixe dos ombros (passo 6). |
| Exportou e o arquivo ficou muito grande | Normal, entre 10 e 15 MB. Eu comprimo na integração. |
