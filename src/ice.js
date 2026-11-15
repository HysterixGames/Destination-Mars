function addDepositFrame(texture,name,x,y,width,height){
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');ctx.drawImage(texture.getSourceImage(),x,y,width,height,0,0,width,height);
    const pixels=ctx.getImageData(0,0,width,height).data,rows=new Uint32Array(height),cols=new Uint32Array(width);
    for(let py=0;py<height;py++)for(let px=0;px<width;px++)if(pixels[(py*width+px)*4+3]>128){rows[py]++;cols[px]++;}
    let left=0,right=width-1,top=0,bottom=height-1;
    while(left<right&&cols[left]<height*0.04)left++;while(right>left&&cols[right]<height*0.04)right--;
    while(top<bottom&&rows[top]<width*0.04)top++;while(bottom>top&&rows[bottom]<width*0.04)bottom--;
    texture.add(name,0,x+left,y+top,right-left+1,bottom-top+1);
}

function attachDepositBody(scene,sprite,node){
    scene.physics.add.existing(sprite,true);scene.buildingBodies.add(sprite);sprite.body.updateFromGameObject();
    const size=depositSize(node),w=size*scene.state.tileWidth,h=size*scene.state.tileHeight;
    const left=sprite.body.position.x,top=sprite.body.position.y;
    sprite.body.setSize(w*0.74,h*0.42,false);sprite.body.setOffset(node.column*scene.state.tileWidth+w*0.13-left,node.row*scene.state.tileHeight+h*0.53-top);
    return sprite;
}
function setDepositVisible(scene,sprite,visible){
    sprite.setVisible(visible);
    if(visible&&!sprite.body.enable){sprite.body.enable=true;scene.physics.world.add(sprite.body);scene.simulation.fleet?.invalidate();}
    if(!visible&&sprite.body.enable){scene.physics.world.disableBody(sprite.body);scene.simulation.fleet?.invalidate();}
}

function upgradeDepositSizes(nodes,scene,kind){
    const state=scene.state;
    for(const node of nodes){
        if(node.size!==undefined)continue;
        const zone={x:Math.floor(node.column/state.zoneWidth),y:Math.floor(node.row/state.zoneHeight)},bounds=scene.screenBounds(zone);
        const all=[...(state.ice?.nodes??[]),...(state.collection?.nodes??[])];
        const points=[];
        for(let y=node.row;y<node.row+3;y++)for(let x=node.column;x<node.column+3;x++){
            if(x>=(zone.x+1)*state.zoneWidth||y>=(zone.y+1)*state.zoneHeight||(x+1)*state.tileWidth>bounds.right|| (y+1)*state.tileHeight>bounds.bottom)continue;
            if(all.some(other=>other!==node&&depositDistance(other,x+0.5,y+0.5)<0.6))continue;
            if(state.connections.some(l=>l.column===x&&l.row===y))continue;
            if(state.buildings.some(b=>{const d=BUILDING_TYPES[b.type];return x>=b.column-1&&x<b.column+d.width+1&&y>=b.row-1&&y<b.row+d.height+1;}))continue;
            points.push({column:x,row:y});
        }
        node.size=chooseDepositSize(node,points);
        if(kind==='ice')node.remainingMilli*=node.size**2;
        else node.remaining=node.depleted?0:COLLECTION_CONFIG.yield*node.size**2;
    }
}

function validateIce(saved, state) {
    if (saved === undefined) return undefined;
    const positions = new Set();
    if (!saved || saved.version !== 1 || !Array.isArray(saved.nodes) || saved.nodes.length > 12) throw new Error('Invalid ice field');
    for (const n of saved.nodes) {
        const size=depositSize(n);
        const key = `${n.column},${n.row}`;
        if (!Number.isInteger(size)||size<1||size>3||!Number.isInteger(n.column) || n.column < 0 || n.column+size > state.zoneWidth * 3 ||
            !Number.isInteger(n.row) || n.row < 0 || n.row+size > state.zoneHeight * 2 ||
            ![1, 2, 3].includes(n.variant) || !Number.isSafeInteger(n.remainingMilli) || n.remainingMilli < 0 ||
            n.remainingMilli > SIMULATION_CONFIG.initialIceMilli*size*size || positions.has(key)) throw new Error('Invalid ice deposit');
        if(Math.floor(n.column/state.zoneWidth)!==Math.floor((n.column+size-1)/state.zoneWidth)||Math.floor(n.row/state.zoneHeight)!==Math.floor((n.row+size-1)/state.zoneHeight))throw new Error('Ice crosses zone');
        for(let y=n.row;y<n.row+size;y++)for(let x=n.column;x<n.column+size;x++){const cell=`${x},${y}`;if(positions.has(cell))throw new Error('Overlapping ice');positions.add(cell);}
    }
    return saved;
}

class IceField {
    constructor(scene) {
        this.scene = scene;
        scene.state.ice = validateIce(scene.state.ice, scene.state) ?? { version: 1, nodes: this.generate() };
        this.nodes = scene.state.ice.nodes;
        upgradeDepositSizes(this.nodes,scene,'ice');
        const texture=scene.textures.get('ice-deposits'),image=texture.getSourceImage();
        if(!texture.has('ice-1-1'))for(let size=1;size<=3;size++)for(let variant=1;variant<=3;variant++){
            const x=Math.round((variant-1)*image.width/3),y=Math.round((size-1)*image.height/3);
            addDepositFrame(texture,`ice-${size}-${variant}`,x,y,Math.round(variant*image.width/3)-x,Math.round(size*image.height/3)-y);
        }
        this.sprites=this.nodes.map(n=>{
            const frame=`ice-${depositSize(n)}-${n.variant}`,source=texture.get(frame),width=depositSize(n)*scene.state.tileWidth;
            return attachDepositBody(scene,scene.add.image((n.column+depositSize(n)/2)*scene.state.tileWidth,(n.row+depositSize(n))*scene.state.tileHeight,'ice-deposits',frame)
                .setOrigin(0.5,1).setDisplaySize(width,width*source.height/source.width).setDepth(worldDepth((n.row+depositSize(n))*scene.state.tileHeight)),n);
        });
        this.refresh();
    }
    generate() {
        const scene = this.scene, state = scene.state, nodes = [];
        for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) {
            const bounds = scene.screenBounds({ x, y }), points = [];
            for (let row = y * state.zoneHeight; row < (y + 1) * state.zoneHeight; row++) for (let column = x * state.zoneWidth; column < (x + 1) * state.zoneWidth; column++) {
                const px = (column + 0.5) * state.tileWidth, py = (row + 0.5) * state.tileHeight;
                if (px < bounds.left + state.tileWidth * 2 || px > bounds.right - state.tileWidth * 2 ||
                    py < bounds.top + state.tileHeight * 2 || py > bounds.bottom - state.tileHeight * 2 ||
                    Math.hypot(px - scene.player.x, py - scene.player.y) < state.tileWidth * 3) continue;
                if (state.buildings.some(b => { const d = BUILDING_TYPES[b.type]; return column >= b.column - 2 && column <= b.column + d.width + 1 && row >= b.row - 2 && row <= b.row + d.height + 1; }) ||
                    state.connections.some(l => Math.abs(l.column - column) + Math.abs(l.row - row) <= 1) ||
                    state.collection?.nodes.some(n => !n.depleted && Math.hypot(n.column - column, n.row - row) < 3)) continue;
                points.push({ column, row });
            }
            for (let i = 0; i < 2 && points.length; i++) {
                const point = points.splice(Math.floor(Math.random() * points.length), 1)[0];
                const size=chooseDepositSize(point,points);
                nodes.push({ ...point, size, variant: nodes.length % 3 + 1, remainingMilli: scene.simulation.config.initialIceMilli*size*size });
                for (let j = points.length - 1; j >= 0; j--) if (depositDistance({ ...point,size },points[j].column+0.5,points[j].row+0.5)<3) points.splice(j, 1);
            }
        }
        return nodes;
    }
    refresh() { this.nodes.forEach((node, i) => setDepositVisible(this.scene,this.sprites[i],node.remainingMilli > 0)); }
}
