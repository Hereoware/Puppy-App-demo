"""Stack the layers like the game does; optional pose to test seams."""
import sys, json
from PIL import Image
import os
O=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'build','out')+'/'; K=4
rig=json.load(open(O+'rig.json'))
def layer(n, angle=0, pivot=None, show=True):
    im=Image.open(O+n+'.png')
    if angle and pivot: im=im.rotate(angle, resample=Image.BICUBIC, center=(pivot[0]*K,pivot[1]*K))
    return im
def stack(pose, eyes='eyes', mouth=None, tongue=False):
    cv=Image.new('RGBA',(960,1040),(236,224,204,255))
    P=rig['pivots']
    order=[('tail',pose.get('tail',0),P['tail']),('body',0,None),('leg-left',pose.get('leg',0),P['legLeft']),('leg-right',-pose.get('leg',0),P['legRight']),('head',0,None)]
    if mouth: order.append((mouth,0,None))
    if tongue: order.append(('tongue',0,None))
    order += [('ear-left',pose.get('ear',0),P['earLeft']),('ear-right',-pose.get('ear',0),P['earRight']),(eyes,0,None)]
    for n,a,p in order: cv.alpha_composite(layer(n,a,p))
    return cv
shots=[stack({}),stack({},'eyes-happy'),stack({},'eyes',None,True),stack({},'eyes-happy','mouth-open'),
       stack({'tail':18,'leg':-18,'ear':-15}),stack({'tail':-14,'leg':22,'ear':15},'eyes-happy',None,True)]
sheet=Image.new('RGBA',(3*480,2*520),(255,255,255,255))
for i,s in enumerate(shots): sheet.alpha_composite(s.resize((480,520),Image.LANCZOS),((i%3)*480,(i//3)*520))
sheet.save(O+'../preview.png')
