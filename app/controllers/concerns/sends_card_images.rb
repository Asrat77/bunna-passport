# Sends a rendered card, honouring a single HTTP Range.
#
# Telegram's servers fetch a photo_url in pieces when a phone asks for it
# (iPhone Telegram does; Android seemed to take it whole). send_data ignores
# Range and answers every piece with the whole file from byte 0, so the
# picture came out right for its first piece and then black (PNG) or grey
# (JPEG) for the rest. Answering each piece with just its bytes fixes it.
module SendsCardImages
  private
    def send_card_image(data, type:, filename:)
      response.headers["Accept-Ranges"] = "bytes"
      ranges = Rack::Utils.get_byte_ranges(request.headers["Range"], data.bytesize)

      if ranges && ranges.empty?
        response.headers["Content-Range"] = "bytes */#{data.bytesize}"
        head :range_not_satisfiable
      elsif ranges&.one?
        range = ranges.first
        response.headers["Content-Range"] = "bytes #{range.begin}-#{range.end}/#{data.bytesize}"
        send_data data.byteslice(range), type:, disposition: "inline", filename:, status: :partial_content
      else
        send_data data, type:, disposition: "inline", filename:
      end
    end
end
