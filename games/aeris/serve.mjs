import {server} from './network/test-server.mjs'

const port=Number(process.env.PORT||4173)
const host=process.env.HOST||'127.0.0.1'
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT')
const app=server()
app.listen(port,host,()=>console.log('AERIS  http://'+host+':'+port+'/aeris'))
for(const s of ['SIGINT','SIGTERM'])process.once(s,()=>app.close())
