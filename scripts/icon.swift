import AppKit
let target = URL(fileURLWithPath:CommandLine.arguments[1])
for base in [16,32,128,256,512] {
    for factor in [1,2] {
        let size = base*factor
        let rep = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:size,pixelsHigh:size,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:rep)
        let ctx = NSGraphicsContext.current!.cgContext
        ctx.scaleBy(x:CGFloat(size)/1024,y:CGFloat(size)/1024)
        let tile = NSBezierPath(roundedRect:NSRect(x:52,y:52,width:920,height:920),xRadius:207,yRadius:207)
        NSGradient(starting:NSColor(srgbRed:0.09,green:0.065,blue:0.12,alpha:1),ending:NSColor(srgbRed:0.39,green:0.28,blue:0.28,alpha:1))!.draw(in:tile,angle:75)
        NSColor(white:1,alpha:0.3).setStroke()
        tile.lineWidth=5
        tile.stroke()
        for y in [330,493,656] {
            let shape=NSBezierPath()
            shape.move(to:NSPoint(x:512,y:y+159))
            shape.line(to:NSPoint(x:820,y:y))
            shape.line(to:NSPoint(x:512,y:y-159))
            shape.line(to:NSPoint(x:204,y:y))
            shape.close()
            shape.lineJoinStyle = .round
            shape.lineWidth=30
            NSColor(srgbRed:0.98,green:0.79,blue:0.62,alpha:0.3).setFill()
            shape.fill()
            NSColor(srgbRed:1,green:0.89,blue:0.75,alpha:0.95).setStroke()
            shape.stroke()
        }
        NSGraphicsContext.restoreGraphicsState()
        let filename="icon_\(base)x\(base)"+(factor==2 ? "@2x":"")+".png"
        try rep.representation(using:.png,properties:[:])!.write(to:target.appendingPathComponent(filename))
    }
}
