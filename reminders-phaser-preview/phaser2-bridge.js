(() => {
  const CDN="https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.min.js";
  const mount=document.querySelector("#phaser-scene-mount");
  const status=document.querySelector("#preview-status");
  const config=window.PUPPY_PHASER2_CONFIG;
  const dogRig={size:{width:240,height:260},feet:{x:120,y:250},neck:{x:120,y:150},layers:[
    {key:"tail",file:"tail.svg",pivot:[172,232]},
    {key:"body",file:"body.svg"},
    {key:"legLeft",file:"leg-left.svg",pivot:[94,180]},
    {key:"legRight",file:"leg-right.svg",pivot:[146,180]},
    {key:"face",file:"head.svg",inHead:true},
    {key:"tongue",file:"tongue.svg",inHead:true,hidden:true},
    {key:"earLeft",file:"ear-left.svg",inHead:true,pivot:[84,50]},
    {key:"earRight",file:"ear-right.svg",inHead:true,pivot:[156,50]},
    {key:"eyes",file:"eyes.svg",inHead:true,pivot:[120,92]},
    {key:"eyesHappy",file:"eyes-happy.svg",inHead:true,hidden:true},
  ]};

  function loadPhaser(){
    if(window.Phaser)return Promise.resolve();
    return new Promise((resolve,reject)=>{
      const script=document.createElement("script");script.src=CDN;script.onload=()=>window.Phaser?resolve():reject(Error("Phaser did not initialize"));script.onerror=()=>reject(Error("Could not load Phaser from CDN"));document.head.appendChild(script);
    });
  }

  function park(scene,w,h){
    const bg=scene.add.image(w/2,h/2,"env:park-bg").setDisplaySize(w,h);
    const canopy=scene.add.image(w/2,h/2,"env:park-canopy").setDisplaySize(w,h).setOrigin(.5,.5);
    scene.tweens.add({targets:canopy,scaleX:{from:.992,to:1.012},duration:2600,ease:"Sine.InOut",yoyo:true,repeat:-1});
    // The updated base scene already contains the distant people; keep them still.
    return;
    const g=scene.add.graphics();
    g.fillGradientStyle(0x9edcff,0x9edcff,0xdaf1ff,0xdaf1ff,1);g.fillRect(0,0,w,h*.59);
    g.fillStyle(0xffe39a,1);g.fillCircle(w*.82,h*.16,Math.min(w,h)*.055);
    g.fillStyle(0xffffff,.82);g.fillEllipse(w*.2,h*.18,90,28);g.fillEllipse(w*.24,h*.17,55,24);g.fillEllipse(w*.61,h*.25,72,24);
    g.fillStyle(0x8dbd72,1);g.fillEllipse(w*.15,h*.59,w*.56,h*.2);g.fillEllipse(w*.73,h*.6,w*.7,h*.23);
    g.fillStyle(0x9fcf7f,1);g.fillRect(0,h*.57,w,h*.43);
    // Curving path through the park.
    g.fillStyle(0xe8d4a7,1);g.fillPoints([new Phaser.Geom.Point(w*.44,h),new Phaser.Geom.Point(w*.58,h),new Phaser.Geom.Point(w*.53,h*.65),new Phaser.Geom.Point(w*.48,h*.65)],true);
    for(const [x,y,s] of [[.09,.58,.9],[.3,.62,.62],[.91,.58,.82]]){
      const tree=scene.add.container(w*x,h*y);
      tree.add(scene.add.rectangle(0,28*s,14*s,58*s,0x936044));
      const crown=scene.add.container(0,-8*s);crown.add([scene.add.circle(0,0,34*s,0x6fa66a),scene.add.circle(-19*s,13*s,22*s,0x7fb675),scene.add.circle(18*s,14*s,21*s,0x81b978)]);tree.add(crown);
      scene.tweens.add({targets:crown,angle:{from:-3,to:3},duration:1800+Math.random()*500,ease:"Sine.InOut",yoyo:true,repeat:-1});
    }
    // Distant walkers cross the path at a slow, unobtrusive pace.
    for(let i=0;i<2;i++){
      const person=scene.add.container(-30-i*150,h*(.68+i*.055));
      person.add([scene.add.circle(0,-13,5,0x805c52),scene.add.rectangle(0,0,8,20,i?0x6e87a7:0xd98468),scene.add.line(-2,8,0,0,0,14,0x6e594e,2),scene.add.line(2,8,0,0,0,14,0x6e594e,2)]);
      scene.tweens.add({targets:person,x:w+40,duration:18000+i*5000,repeat:-1,onRepeat:()=>{person.x=-35;person.y=h*(.68+Math.random()*.08)}});
    }
  }

  function beach(scene,w,h){
    scene.add.image(w/2,h/2,"env:beach-bg").setDisplaySize(w,h);
    const waves=scene.add.image(w/2,h*.49,"env:beach-waves").setDisplaySize(w,h);
    const gulls=scene.add.image(w/2,h/2,"env:beach-gulls").setDisplaySize(w,h);
    scene.tweens.add({targets:waves,x:w/2+14,y:h*.49,duration:2600,ease:"Sine.InOut",yoyo:true,repeat:-1});
    gulls.setPosition(-w/2,h/2);
    scene.tweens.add({targets:gulls,x:w*1.5,y:h/2-10,duration:24000,ease:"Linear",repeat:-1,onRepeat:()=>{gulls.x=-w/2;gulls.y=h/2}});
    scene.tweens.add({targets:gulls,angle:{from:-.45,to:.45},duration:1200,ease:"Sine.InOut",yoyo:true,repeat:-1});
    return;
    const g=scene.add.graphics();
    g.fillGradientStyle(0x94d8f4,0x94d8f4,0xe0f5ff,0xe0f5ff,1);g.fillRect(0,0,w,h*.53);
    g.fillStyle(0xffe69c,1);g.fillCircle(w*.8,h*.16,Math.min(w,h)*.055);
    g.fillStyle(0xffffff,.85);g.fillEllipse(w*.2,h*.2,90,30);g.fillEllipse(w*.25,h*.19,55,23);
    g.fillStyle(0x47b5d0,1);g.fillRect(0,h*.43,w,h*.34);
    g.fillStyle(0xf1d695,1);g.fillRect(0,h*.72,w,h*.28);
    g.fillStyle(0xf8e5b5,1);g.fillEllipse(w*.53,h*.73,w*.95,h*.1);
    // Repeating wave crests drift along the shore.
    for(let row=0;row<3;row++)for(let i=0;i<4;i++){
      const wave=scene.add.ellipse(i*w*.34+row*w*.12,h*(.49+row*.085),w*.19,8,0xc8f3ed,.76);
      scene.tweens.add({targets:wave,x:wave.x+w*.22,alpha:{from:.2,to:.82},scaleX:{from:.8,to:1.2},duration:2600+row*500,repeat:-1,yoyo:true,ease:"Sine.InOut"});
    }
    // Small gulls glide across the open sky.
    for(let i=0;i<3;i++){
      const gull=scene.add.container(-25-i*65,h*(.17+i*.07));
      gull.add([scene.add.line(-8,0,0,4,8,0,0x596b78,2),scene.add.line(8,0,8,0,16,4,0x596b78,2)]);
      scene.tweens.add({targets:gull,x:w+30,duration:12000+i*3200,repeat:-1,onRepeat:()=>{gull.x=-25;gull.y=h*(.15+Math.random()*.17)}});
    }
  }

  function makeScene(){
    const w=Math.max(340,mount.clientWidth||560),h=Math.max(620,Math.min(820,Math.round(w*1.45)));
    return class EnvironmentPuppyScene extends Phaser.Scene{
      preload(){for(const layer of dogRig.layers)this.load.svg(`dog:${layer.key}`,`assets/puppy/${layer.file}`,{scale:2});this.load.image("env:park-bg","assets/environments/park/park-background.jpg");this.load.image("env:park-canopy","assets/environments/park/park-canopy.png");this.load.image("env:park-people","assets/environments/park/park-people.png");this.load.image("env:beach-bg","assets/environments/beach/beach-background.jpg");this.load.image("env:beach-waves","assets/environments/beach/beach-waves.png");this.load.image("env:beach-gulls","assets/environments/beach/beach-gulls.png");this.load.svg("toy:rope","assets/playroom/rope.svg",{scale:2});this.load.svg("toy:disc","assets/playroom/disc.svg",{scale:2});this.load.svg("toy:heart","assets/playroom/heart.svg",{scale:2})}
      create(){
        const {environment,activity,puppyName,energy}=config;
        if(environment==="beach")beach(this,w,h);else park(this,w,h);
        // Keep the puppy at a modest scale and place it on the visible path:
        // the park path runs through the lower middle; the beach boardwalk is left.
        const groundY=environment==="park"?h*.82:h*.77,dogX=environment==="beach"?w*.31:w*.42;
        const scale=Phaser.Math.Clamp((w*.28)/dogRig.size.width,.38,.72);
        this.add.ellipse(dogX,groundY+22*scale,w*.19,14*scale,0x58452d,.2);
        const dog=this.add.container(dogX,groundY);
        const rig=this.add.container(0,0).setScale(scale);
        const head=this.add.container(dogRig.neck.x-dogRig.feet.x,dogRig.neck.y-dogRig.feet.y);
        const parts={};
        rig.add(this.add.ellipse(0,2,196,26,0x6b4a2b,.16));
        for(const layer of dogRig.layers){
          const [px,py]=layer.pivot||[dogRig.size.width/2,dogRig.size.height/2];
          const base=layer.inHead?dogRig.neck:dogRig.feet;
          const image=this.add.image(px-base.x,py-base.y,`dog:${layer.key}`).setOrigin(px/dogRig.size.width,py/dogRig.size.height).setScale(.5).setVisible(!layer.hidden);
          image.baseScale=.5;
          if(layer.inHead&&!head.parentContainer)rig.add(head);
          (layer.inHead?head:rig).add(image);parts[layer.key]=image;
        }
        if(!head.parentContainer)rig.add(head);
        const petZone=this.add.zone(0,-dogRig.size.height/2+6,210,250).setOrigin(.5).setInteractive({useHandCursor:true});
        rig.add(petZone);dog.add(rig);
        // Match Phaser 1.0's gentle idle: slow tail wag, soft breathing,
        // occasional blink, and a slight ear sway.
        this.tweens.add({targets:parts.tail,angle:{from:-14,to:18},duration:Phaser.Math.Clamp(1700-(energy*100),320,1500),ease:"Sine.InOut",yoyo:true,repeat:-1});
        this.tweens.add({targets:rig,scaleY:scale*1.018,duration:1400,ease:"Sine.InOut",yoyo:true,repeat:-1});
        this.tweens.add({targets:parts.eyes,scaleY:parts.eyes.baseScale*.12,hold:90,duration:110,yoyo:true,repeat:-1,repeatDelay:2600});
        this.tweens.add({targets:parts.earLeft,angle:{from:-3,to:3},duration:2100,ease:"Sine.InOut",yoyo:true,repeat:-1});
        this.tweens.add({targets:parts.earRight,angle:{from:3,to:-3},duration:2100,ease:"Sine.InOut",yoyo:true,repeat:-1});
        dog.setSize(220,230).setInteractive();
        const toy=this.add.image(w*.78,h-147,activity==="tug"?"toy:rope":"toy:disc").setDisplaySize(activity==="tug"?112:64,activity==="tug"?50:64).setInteractive({useHandCursor:true});
        if(activity==="tug")this.input.setDraggable(toy);dog.setVisible(false);toy.setVisible(false);
        const ropeLine=this.add.graphics().setDepth(2);
        const hud=this.add.text(w/2,20,"",{fontFamily:"Avenir Next, Segoe UI, sans-serif",fontSize:"18px",fontStyle:"bold",color:"#4d3b30",backgroundColor:"#fffaf0",padding:{x:16,y:8}}).setOrigin(.5,0).setDepth(10);
        const counter=this.add.text(20,h-112,"",{fontFamily:"Avenir Next, Segoe UI, sans-serif",fontSize:"16px",fontStyle:"bold",color:"#4d3b30",backgroundColor:"#fffaf0",padding:{x:12,y:8}}).setDepth(10);
        const hint=this.add.text(w/2,h-70,"",{fontFamily:"Avenir Next, Segoe UI, sans-serif",fontSize:"16px",fontStyle:"bold",color:"#4d3b30",backgroundColor:"#fffaf0",padding:{x:15,y:10},align:"center",wordWrap:{width:w-40}}).setOrigin(.5).setDepth(10);
        let count=0,busy=false,stage="environment-choice";
        const toyStart={x:toy.x,y:toy.y},dogStart={x:dog.x,y:dog.y};
        const mouthPoint=()=>({x:dog.x,y:dog.y-118*scale});
        const drawRopeLine=()=>{
          ropeLine.clear();if(activity!=="tug"||stage!=="playing")return;
          const mouth=mouthPoint(),endX=toy.x-48,endY=toy.y,sag=Phaser.Math.Clamp(14-(toyStart.x-toy.x)/6,2,14),midX=(endX+mouth.x)/2,midY=(endY+mouth.y)/2+sag;
          ropeLine.lineStyle(7,0x9b6a45,1);ropeLine.beginPath();ropeLine.moveTo(endX,endY);
          for(let i=1;i<=12;i++){const t=i/12;ropeLine.lineTo((1-t)*(1-t)*endX+2*(1-t)*t*midX+t*t*mouth.x,(1-t)*(1-t)*endY+2*(1-t)*t*midY+t*t*mouth.y)}
          ropeLine.strokePath();
        };
        this.events.on("update",drawRopeLine);
        const heart=()=>{const icon=this.add.image(dog.x,dog.y-145,"toy:heart").setDisplaySize(28,28).setDepth(12);this.tweens.add({targets:icon,y:icon.y-55,alpha:0,duration:850,onComplete:()=>icon.destroy()})};
        petZone.on("pointerdown",()=>{if(stage==="playing")heart()});
        const titleStyle={fontFamily:"Avenir Next, Segoe UI, sans-serif",fontSize:"22px",fontStyle:"bold",color:"#49392f",align:"center",wordWrap:{width:w-50}};
        const card=(x,y,label,icon)=>{
          const group=this.add.container(x,y).setDepth(32);
          const panel=this.add.rectangle(0,0,w*.36,104,0xffffff,1).setStrokeStyle(2,0xf0d9c5).setOrigin(.5);
          const art=this.add.text(0,-20,icon,{fontFamily:"Segoe UI Emoji, sans-serif",fontSize:"34px"}).setOrigin(.5);
          const text=this.add.text(0,28,label,{fontFamily:"Avenir Next, Segoe UI, sans-serif",fontSize:"16px",fontStyle:"bold",color:"#49392f"}).setOrigin(.5);
          group.add([panel,art,text]);return group;
        };
        const button=(label,y,callback)=>{
          const group=this.add.container(w/2,y).setDepth(34);
          const bg=this.add.rectangle(0,0,w*.62,54,0xf1795f,1).setOrigin(.5).setInteractive({useHandCursor:true});
          const text=this.add.text(0,0,label,{fontFamily:"Avenir Next, Segoe UI, sans-serif",fontSize:"17px",fontStyle:"bold",color:"#ffffff"}).setOrigin(.5);
          group.add([bg,text]);bg.on("pointerdown",callback);return group;
        };
        const cover=this.add.rectangle(w/2,h/2,w,h,0xfff8ef,.97).setDepth(30);
        let prompt=this.add.text(w/2,h*.2,"Choose today's environment",titleStyle).setOrigin(.5).setDepth(33);
        let first=card(w*.29,h*.39,"Park","🌳"),second=card(w*.71,h*.39,"Beach","🌊");
        const startEnvironment=button("Start",h*.56,()=>{
          if(stage!=="environment-choice")return;stage="environment-reveal";
          const chosen=environment==="park"?first:second,other=environment==="park"?second:first;
          prompt.setText(`Today: ${environment[0].toUpperCase()+environment.slice(1)}`);
          this.tweens.add({targets:chosen,scale:1.12,y:h*.36,duration:380,ease:"Back.Out"});
          this.tweens.add({targets:other,alpha:0,duration:320});startEnvironment.setAlpha(0);
          this.time.delayedCall(950,()=>this.tweens.add({targets:[cover,prompt,chosen],alpha:0,duration:520,onComplete:()=>{
            cover.setVisible(false);prompt.setVisible(false);chosen.setVisible(false);other.setVisible(false);startEnvironment.setVisible(false);
            stage="activity-choice";showActivityChoice();
          }}));
        });
        const showActivityChoice=()=>{
          cover.setVisible(true).setAlpha(1);prompt.setVisible(true).setAlpha(1).setText("Choose today's activity");
          first=card(w*.29,h*.39,"Tug","🪢");second=card(w*.71,h*.39,"Fetch","🥏");
          const chosen=activity==="tug"?first:second,other=activity==="tug"?second:first;
          const startActivity=button("Start play",h*.56,()=>{
            if(stage!=="activity-choice")return;stage="activity-reveal";
            prompt.setText(`Today: ${activity==="tug"?"Tug":"Fetch"}`);
            this.tweens.add({targets:chosen,scale:1.12,y:h*.36,duration:380,ease:"Back.Out"});
            this.tweens.add({targets:other,alpha:0,duration:320});startActivity.setAlpha(0);
            this.time.delayedCall(950,()=>this.tweens.add({targets:[cover,prompt,chosen],alpha:0,duration:520,onComplete:()=>{
              cover.setVisible(false);prompt.setVisible(false);chosen.setVisible(false);other.setVisible(false);startActivity.setVisible(false);
              dog.setVisible(true);toy.setVisible(true);stage="playing";hud.setText(`${puppyName} · ${environment[0].toUpperCase()+environment.slice(1)} · ${activity==="tug"?"Tug":"Fetch"}`);
              counter.setText(activity==="tug"?"Tugs 0/4":"Throws 0/4");hint.setText(activity==="tug"?"Drag the rope sideways four times":"Tap the disc four times to play fetch");
              status.textContent=`Today's environment: ${environment}. Today's activity: ${activity}.`;
            }}));
          });
        };
        function completePlay(){busy=true;stage="complete";toy.disableInteractive();hint.setText("Today's puppy tasks are done!");hud.setText(`${puppyName} · ${environment[0].toUpperCase()+environment.slice(1)} · Done`);status.textContent="Interaction complete.";heart()}
        function advance(){count++;counter.setText(activity==="tug"?`Tugs ${Math.min(count,4)}/4`:`Throws ${Math.min(count,4)}/4`);heart();if(count>=4)completePlay();else hint.setText(activity==="tug"?"Nice pull! Tug again.":"Nice catch! Tap the disc again.")}
        if(activity==="tug"){
          let startX=toyStart.x;
          this.input.on("dragstart",(pointer,gameObject)=>{
            if(gameObject!==toy||stage!=="playing"||busy)return;
            startX=toyStart.x;this.tweens.killTweensOf(toy);toy.y=toyStart.y;toy.setScale(1.05);
          });
          this.input.on("drag",(pointer,gameObject,dragX)=>{
            if(gameObject!==toy||stage!=="playing"||busy)return;
            toy.x=Phaser.Math.Clamp(dragX,w*.1,w*.9);
            const pull=Phaser.Math.Clamp(toy.x-startX,-84,84);head.setAngle(-pull/8);
          });
          this.input.on("dragend",(pointer,gameObject)=>{
            if(gameObject!==toy||stage!=="playing"||busy)return;
            toy.setScale(1);const pull=Math.abs(startX-toy.x);head.setAngle(0);
            this.tweens.add({targets:toy,x:toyStart.x,y:toyStart.y,duration:180,ease:"Quad.Out"});
            if(pull>=52){advance();if(stage==="playing")hint.setText("Nice pull! Tug again.")}
          });
        }else{
          const throwDisc=()=>{
            if(stage!=="playing"||busy)return;
            busy=true;toy.disableInteractive();
            const land={x:count%2===0?w*.19:w*.81,y:h*.55},arcTop=h*.48;
            this.tweens.add({targets:toy,x:land.x,angle:720,duration:620,ease:"Sine.Out",onUpdate:tween=>{
              const t=tween.progress;toy.y=((1-t)*(1-t)*toyStart.y)+(2*(1-t)*t*arcTop)+(t*t*land.y);
            },onComplete:()=>{
              const catchOffset=land.x<dogStart.x?w*.12:-w*.12;
              this.tweens.add({targets:dog,x:land.x+catchOffset,duration:420,ease:"Quad.Out",onUpdate:()=>{
                const mouth=mouthPoint();toy.setPosition(mouth.x+12*scale,mouth.y+10*scale);
              },onComplete:()=>{
                this.tweens.add({targets:dog,x:dogStart.x,duration:520,ease:"Quad.InOut",onUpdate:()=>{
                  const mouth=mouthPoint();toy.setPosition(mouth.x+12*scale,mouth.y+10*scale);
                },onComplete:()=>{
                dog.setPosition(dogStart.x,dogStart.y);toy.setPosition(toyStart.x,toyStart.y).setAngle(0);busy=false;advance();
                if(stage==="playing")toy.setInteractive({useHandCursor:true});
                }});
              }});
            }});
          };
          toy.on("pointerdown",throwDisc);
        }
        status.textContent="Choose an environment, reveal today's setting, then choose and reveal today's activity.";
        mount.dataset.phaserPending="false";mount.classList.add("is-phaser-ready");mount.closest(".activity-screen")?.classList.add("has-phaser-scene");
      }
    }
  }

  loadPhaser().then(()=>{
    const width=Math.max(340,Math.round(mount.clientWidth||560));
    window.__puppyPhaser2Game=new Phaser.Game({type:Phaser.AUTO,parent:mount,width,height:Math.max(620,Math.min(820,Math.round(width*1.45))),transparent:true,backgroundColor:"rgba(0,0,0,0)",scene:makeScene(),scale:{mode:Phaser.Scale.NONE},render:{antialias:true},input:{touch:{capture:false}}});
  }).catch(error=>{console.error("Phaser 2.0 failed to load",error);status.textContent="Phaser could not load. Check the network and refresh."});
})();
