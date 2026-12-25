// Two overlapping moving read heads change pitch without changing talking speed.
class CourtVoice extends AudioWorkletProcessor {
  constructor(){
    super();
    this.buffer=new Float32Array(Math.ceil(sampleRate*.12));
    this.head=0;this.phase=0;this.carrier=0;
    this.ratio=1;this.metal=0;
    this.port.onmessage=({data})=>{
      this.ratio=2**(data.pitch/12);
      this.metal=data.metal/100;
    };
  }
  read(phase){
    const b=this.buffer;
    const index=(this.head+b.length-2-phase*sampleRate*.045)%b.length;
    const i=Math.floor(index);
    return b[i]+(b[(i+1)%b.length]-b[i])*(index-i);
  }
  process(inputs,outputs){
    const x=inputs[0]?.[0], y=outputs[0][0];
    if(!x)return true;
    for(let i=0;i<y.length;i++){
      this.buffer[this.head]=x[i];
      let v=x[i];
      if(this.ratio!==1){
        const a=this.phase, w=.5-.5*Math.cos(a*2*Math.PI);
        v=w*this.read(a)+(1-w)*this.read((a+.5)%1);
        this.phase=(a+(1-this.ratio)/(sampleRate*.045)+1)%1;
      }
      this.head=(this.head+1)%this.buffer.length;
      this.carrier=(this.carrier+49/sampleRate)%1;
      y[i]=v*(1-this.metal+this.metal*Math.sin(this.carrier*Math.PI*2));
    }
    return true;
  }
}
registerProcessor("court-voice",CourtVoice);
